import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:socket_io_client/socket_io_client.dart' as IO;
import 'package:timeago/timeago.dart' as timeago;
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:geolocator/geolocator.dart'; // Added Geolocator

class ThreatsPage extends StatefulWidget {
  const ThreatsPage({super.key});

  @override
  State<ThreatsPage> createState() => _ThreatsPageState();
}

class _ThreatsPageState extends State<ThreatsPage> {
  List<dynamic> _hazards = [];
  bool _isLoading = true;
  late IO.Socket socket;
  
  // Weather variables
  Map<String, dynamic>? _weatherData;
  bool _isLoadingWeather = true;
  String _weatherError = '';
  
  final FlutterLocalNotificationsPlugin flutterLocalNotificationsPlugin = FlutterLocalNotificationsPlugin();

  // Use appropriate localhost mapping based on platform
  String get baseUrl => Platform.isAndroid ? 'http://10.0.2.2:5000' : 'http://localhost:5000';

  @override
  void initState() {
    super.initState();
    _fetchHazards();
    _initSocket();
    _initializeNotifications();
    _fetchLiveWeather(); // Fetch live weather on load
  }

  Future<void> _fetchLiveWeather() async {
    try {
      // 1. Force the location explicitly instead of failing when emulator GPS is broken
      _fetchWeatherForLocation(6.9271, 79.8612); // Colombo coordinates
    } catch (e) {
      if (mounted) {
        setState(() {
          _weatherError = e.toString();
          _isLoadingWeather = false;
        });
      }
    }
  }

  Future<void> _fetchWeatherForLocation(double lat, double lon) async {
    try {
      // 3. Fetch from Open-Meteo (Free, No API Key required!)
      final url = 'https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon&current_weather=true';
      final response = await http.get(Uri.parse(url));

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        if (mounted) {
          setState(() {
            _weatherData = data['current_weather'];
            _isLoadingWeather = false;
          });
        }
      } else {
        throw Exception('Failed to load weather data');
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _weatherError = e.toString();
          _isLoadingWeather = false;
        });
      }
    }
  }

  void _initializeNotifications() async {
    const AndroidInitializationSettings initializationSettingsAndroid = AndroidInitializationSettings('@mipmap/ic_launcher');
    const InitializationSettings initializationSettings = InitializationSettings(android: initializationSettingsAndroid);
    await flutterLocalNotificationsPlugin.initialize(initializationSettings);
  }

  Future<void> _showNativeNotification(String title, String body) async {
    const AndroidNotificationDetails androidDetails = AndroidNotificationDetails(
      'hazard_channel_id',
      'Hazard Alerts',
      channelDescription: 'Notifications for new travel hazards',
      importance: Importance.max,
      priority: Priority.high,
      color: Colors.red,
      icon: '@mipmap/ic_launcher',
    );
    const NotificationDetails platformDetails = NotificationDetails(android: androidDetails);
    
    await flutterLocalNotificationsPlugin.show(
      DateTime.now().millisecond, // Unique ID
      title,
      body,
      platformDetails,
    );
  }

  @override
  void dispose() {
    socket.disconnect();
    super.dispose();
  }

  void _initSocket() {
    socket = IO.io(baseUrl, <String, dynamic>{
      'transports': ['websocket', 'polling'],
      'query': {'client': 'flutter-mobile-app'},
      'autoConnect': true,
    });

    socket.onConnect((_) {
      debugPrint('Connected to Socket.IO backend');
    });

    socket.on('threat:created', (data) {
      if (mounted) {
        setState(() {
          // Prepend the new threat
          _hazards.insert(0, data);
        });
        
        final title = '⚠️ New ${data['severity'].toString().toUpperCase()} Alert: ${data['title']}';
        final body = '${data['description']} (${data['address'] ?? data['location'] ?? ''})';
        
        // Show in-app banner
        _showNotificationBanner(title: title, body: body);
        
        // Show actual OS push notification
        _showNativeNotification(title, body);
      }
    });

    socket.on('threat:updated', (data) {
      if (mounted) {
        setState(() {
          if (data['status'] == 'resolved') {
            _hazards.removeWhere((item) => item['_id'] == data['_id']);
            _showNativeNotification('✅ Alert Resolved', '${data['title']} is now safe.');
          } else {
            int index = _hazards.indexWhere((item) => item['_id'] == data['_id']);
            if (index != -1) {
              _hazards[index] = data;
            } else {
              _hazards.insert(0, data);
            }
          }
        });
      }
    });

    socket.on('threat:deleted', (data) {
      if (mounted) {
        setState(() {
          _hazards.removeWhere((item) => item['_id'] == data['_id']);
        });
      }
    });

    socket.on('notification:threat', (data) {
      if (mounted) {
        _showNotificationBanner(
          title: 'System Alert: ${data['title']}',
          body: data['body'] ?? ''
        );
      }
    });
  }

  void _showNotificationBanner({required String title, required String body}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
            const SizedBox(height: 4),
            Text(body, style: const TextStyle(fontSize: 12)),
          ],
        ),
        backgroundColor: Colors.red.shade800,
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 5),
        margin: const EdgeInsets.only(top: 50, left: 10, right: 10),
        dismissDirection: DismissDirection.horizontal,
      )
    );
  }

  Future<void> _fetchHazards() async {
    try {
      final response = await http.get(Uri.parse('$baseUrl/api/threats'));
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            final data = json.decode(response.body);
            if (data is List) {
                // Ensure we ONLY keep threats where status == 'active'
                _hazards = data.where((t) => t['status'] == 'active').toList();
            } else if (data['items'] != null) {
                // If it comes wrapped in items, also force filter it!
                final List items = data['items'];
                _hazards = items.where((t) => t['status'] == 'active').toList();
            } else {
                _hazards = [];
            }
            _isLoading = false;
          });
        }
      } else {
        throw Exception('Failed to load hazards');
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  IconData _getIconForType(String? type) {
    switch (type?.toLowerCase()) {
      case 'flood': return Icons.water_damage;
      case 'landslide': return Icons.terrain;
      case 'wildlife': return Icons.pets;
      case 'road_block': return Icons.remove_road;
      case 'accident': return Icons.car_crash;
      case 'weather': return Icons.thunderstorm;
      case 'crime': return Icons.gavel;
      default: return Icons.warning_amber_rounded;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFFF3E0), // Creamy background
      appBar: AppBar(
        backgroundColor: const Color(0xFFFFF3E0),
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: Color(0xFF5D4037)),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Live Threats & Weather',
          style: GoogleFonts.exo(color: const Color(0xFF5D4037), fontWeight: FontWeight.bold),
        ),
      ),
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // --- Live Weather Section ---
            Text('Live Weather Data', style: GoogleFonts.exo(fontSize: 18, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
            const SizedBox(height: 15),
            _isLoadingWeather 
                ? const Center(child: CircularProgressIndicator())
                : _weatherError.isNotEmpty 
                    ? Text('Could not fetch live weather. Please enable location services.', style: const TextStyle(color: Colors.red))
                    : _buildLiveWeatherCard(),

            const SizedBox(height: 30),

            // --- Admin Reported Hazards Section ---
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Active Hazard Reports', style: GoogleFonts.exo(fontSize: 18, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(color: Colors.red.shade100, borderRadius: BorderRadius.circular(10)),
                  child: Text('Live Updates', style: GoogleFonts.exo(fontSize: 10, fontWeight: FontWeight.bold, color: Colors.red.shade800)),
                )
              ],
            ),
            const SizedBox(height: 15),
            
            // Fetch and Display Real Data from MongoDB via Node.js
            if (_isLoading)
              const Center(child: CircularProgressIndicator())
            else if (_hazards.isEmpty)
              const Center(child: Text("No active hazards reported at this time.", style: TextStyle(color: Colors.grey)))
            else
              ..._hazards.map((h) {
                // Parse dates and format with timeago
                String dateStr = 'Recent';
                if (h['createdAt'] != null) {
                  try {
                    DateTime createdDate = DateTime.parse(h['createdAt']);
                    dateStr = timeago.format(createdDate);
                  } catch (e) {
                    dateStr = h['createdAt'];
                  }
                }
                
                String address = h['address'] ?? h['location']?['coordinates']?.toString() ?? 'Unknown Location';
                if (h['radius'] != null) {
                  address += ' (${(h['radius'] / 1000).toStringAsFixed(1)}km radius)';
                }
                
                return _buildHazardCard(
                  title: h['title'] ?? 'Unknown Hazard',
                  type: h['type'] ?? 'other',
                  location: address,
                  date: dateStr,
                  description: h['description'] ?? '',
                  severity: h['severity'] ?? 'medium',
                  imageUrl: h['image'],
                );
              }),
          ],
        ),
      ),
    );
  }

  Widget _buildLiveWeatherCard() {
    // Determine condition based on WMO code from Open-Meteo
    final code = _weatherData?['weathercode'] ?? 0;
    String condition = "Clear Skies";
    IconData icon = Icons.wb_sunny;
    List<Color> gradient = [const Color(0xFF4FC3F7), const Color(0xFF0288D1)]; // Default sunny blue
    
    if (code >= 1 && code <= 3) {
      condition = "Partly Cloudy";
      icon = Icons.cloud;
    } else if (code >= 51 && code <= 67) {
      condition = "Raining";
      icon = Icons.water_drop;
      gradient = [Colors.blueGrey.shade400, Colors.blueGrey.shade700];
    } else if (code >= 95) {
      condition = "Thunderstorms";
      icon = Icons.thunderstorm;
      gradient = [Colors.deepPurple.shade400, Colors.deepPurple.shade900];
    }

    final temp = _weatherData?['temperature']?.toString() ?? "--";
    final wind = _weatherData?['windspeed']?.toString() ?? "--";

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(colors: gradient), 
        borderRadius: BorderRadius.circular(20),
        boxShadow: [BoxShadow(color: gradient.last.withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 5))],
      ),
      child: Row(
        children: [
          Icon(icon, color: Colors.white, size: 50),
          const SizedBox(width: 20),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('$temp°C - $condition', style: GoogleFonts.exo(fontSize: 18, fontWeight: FontWeight.bold, color: Colors.white)),
                Text('Current Location', style: GoogleFonts.exo(fontSize: 14, color: Colors.white70)),
                const SizedBox(height: 5),
                Text('Wind Speed: $wind km/h. Keep an eye on local alerts.', style: GoogleFonts.exo(fontSize: 12, color: Colors.white)),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHazardCard({
    required String title, 
    required String type,
    required String location, 
    required String date, 
    required String description, 
    required String severity,
    String? imageUrl,
  }) {
    Color badgeColor;
    switch (severity.toLowerCase()) {
      case 'critical': badgeColor = Colors.red.shade900; break;
      case 'high': badgeColor = Colors.red.shade600; break;
      case 'low': badgeColor = Colors.green.shade600; break;
      default: badgeColor = Colors.orange.shade600; // medium
    }
    
    return Container(
      margin: const EdgeInsets.only(bottom: 15),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(15),
        border: Border.all(color: badgeColor.withValues(alpha: 0.3), width: 2),
        boxShadow: [BoxShadow(color: badgeColor.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, 5))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(color: badgeColor.withValues(alpha: 0.1), shape: BoxShape.circle),
                      child: Icon(_getIconForType(type), color: badgeColor, size: 18),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(title, style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037)), maxLines: 2, overflow: TextOverflow.ellipsis),
                    ),
                  ],
                ),
              ),
              Container(
                margin: const EdgeInsets.only(left: 8),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(color: badgeColor, borderRadius: BorderRadius.circular(12)),
                child: Text(severity.toUpperCase(), style: GoogleFonts.exo(fontSize: 9, fontWeight: FontWeight.bold, color: Colors.white, letterSpacing: 0.5)),
              )
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              const Icon(Icons.location_on, size: 14, color: Colors.grey),
              const SizedBox(width: 5),
              Expanded(child: Text(location, style: GoogleFonts.exo(fontSize: 12, color: Colors.grey.shade700, fontWeight: FontWeight.bold), maxLines: 2, overflow: TextOverflow.ellipsis)),
              const SizedBox(width: 10),
              const Icon(Icons.access_time, size: 12, color: Colors.grey),
              const SizedBox(width: 4),
              Text(date, style: GoogleFonts.exo(fontSize: 10, color: Colors.grey.shade500)),
            ],
          ),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 10),
            child: Divider(height: 1, color: Color(0xFFEEEEEE)),
          ),
          Text(description, style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade800, height: 1.4)),
          if (imageUrl != null && imageUrl.isNotEmpty) ...[
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Image.network(
                imageUrl.startsWith('http') ? imageUrl : '$baseUrl$imageUrl',
                height: 150,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (context, error, stackTrace) => const SizedBox.shrink(),
              ),
            ),
          ]
        ],
      ),
    );
  }
}
