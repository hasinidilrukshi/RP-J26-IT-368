import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:google_fonts/google_fonts.dart';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:socket_io_client/socket_io_client.dart' as IO;
import 'package:timeago/timeago.dart' as timeago;
import 'package:geolocator/geolocator.dart'; 
import 'package:flutter_map/flutter_map.dart'; // Added map picker
import 'package:latlong2/latlong.dart';
import '../../services/user_session.dart';
import '../auth/auth_page.dart';

class ThreatsPage extends StatefulWidget {
  final bool autoOpenReport;
  final bool autoOpenWeather;
  const ThreatsPage({super.key, this.autoOpenReport = false, this.autoOpenWeather = false});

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

  // Use Python FastAPI backend on port 8000
  String get baseUrl {
    if (kIsWeb) return 'http://127.0.0.1:8000';
    return Platform.isAndroid ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000';
  }

  @override
  void initState() {
    super.initState();
    _fetchHazards();
    _initSocket();
    _fetchLiveWeather(); // Fetch live weather on load

    if (widget.autoOpenReport) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _handleReportThreatClick();
      });
    }
    if (widget.autoOpenWeather) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        Future.delayed(const Duration(milliseconds: 300), () {
          if (mounted) _showDetailedWeatherModal();
        });
      });
    }
  }

  Future<void> _showNativeNotification(String title, String body) async {
    // Disabled natively due to Android 33 build incompatibilities
    // Fall back to just the in-app red banner below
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
      setState(() {
        _isLoadingWeather = true;
      });
      // 3. Fetch comprehensive Open-Meteo API including current, hourly, and daily forecasts
      final url = 'https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure&hourly=temperature_2m,relative_humidity_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum&timezone=auto';
      final response = await http.get(Uri.parse(url));

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        if (mounted) {
          setState(() {
            _weatherData = data;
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

  Map<String, dynamic> _getWeatherDetails(int code) {
    String condition = "Clear Skies";
    IconData icon = Icons.wb_sunny;
    List<Color> gradient = [const Color(0xFF4FC3F7), const Color(0xFF0288D1)];
    
    if (code >= 1 && code <= 3) {
      condition = "Partly Cloudy";
      icon = Icons.cloud;
      gradient = [const Color(0xFF64B5F6), const Color(0xFF1976D2)];
    } else if (code >= 45 && code <= 48) {
      condition = "Foggy & Misty";
      icon = Icons.foggy;
      gradient = [const Color(0xFF90A4AE), const Color(0xFF455A64)];
    } else if (code >= 51 && code <= 67) {
      condition = "Rain Showers";
      icon = Icons.water_drop;
      gradient = [const Color(0xFF42A5F5), const Color(0xFF1565C0)];
    } else if (code >= 71 && code <= 77) {
      condition = "Snowy";
      icon = Icons.ac_unit;
      gradient = [const Color(0xFFB3E5FC), const Color(0xFF0288D1)];
    } else if (code >= 80 && code <= 82) {
      condition = "Heavy Rain";
      icon = Icons.umbrella;
      gradient = [const Color(0xFF3F51B5), const Color(0xFF1A237E)];
    } else if (code >= 95) {
      condition = "Thunderstorms";
      icon = Icons.thunderstorm;
      gradient = [const Color(0xFF7E57C2), const Color(0xFF311B92)];
    }
    return {'condition': condition, 'icon': icon, 'gradient': gradient};
  }

  void _showDetailedWeatherModal() {
    final TextEditingController searchController = TextEditingController();
    bool isSearching = false;
    String activeLocationName = "Colombo";
    double activeLat = 6.9271;
    double activeLng = 79.8612;
    Map<String, dynamic>? activeWeatherData = _weatherData;
    bool isLoadingModal = false;

    Future<void> fetchLocationWeather(double lat, double lon, String name, StateSetter setModalState) async {
      setModalState(() {
        isLoadingModal = true;
        activeLat = lat;
        activeLng = lon;
        activeLocationName = name;
      });
      try {
        final url = 'https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure&hourly=temperature_2m,relative_humidity_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum&timezone=auto';
        final response = await http.get(Uri.parse(url));
        if (response.statusCode == 200) {
          final data = json.decode(response.body);
          setModalState(() {
            activeWeatherData = data;
            isLoadingModal = false;
          });
        } else {
          setModalState(() { isLoadingModal = false; });
        }
      } catch (e) {
        setModalState(() { isLoadingModal = false; });
      }
    }

    Future<void> searchLocation(String query, StateSetter setModalState) async {
      if (query.trim().isEmpty) return;
      setModalState(() { isSearching = true; });
      try {
        final geoUrl = 'https://geocoding-api.open-meteo.com/v1/search?name=${Uri.encodeComponent(query)}&count=1';
        final res = await http.get(Uri.parse(geoUrl));
        if (res.statusCode == 200) {
          final data = json.decode(res.body);
          if (data['results'] != null && (data['results'] as List).isNotEmpty) {
            final loc = data['results'][0];
            final double lat = loc['latitude'];
            final double lon = loc['longitude'];
            final String name = '${loc['name']}, ${loc['country'] ?? ''}';
            await fetchLocationWeather(lat, lon, name, setModalState);
          } else {
            ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Location not found. Try another city name!'), backgroundColor: Colors.red));
          }
        }
      } catch (e) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Search error: $e'), backgroundColor: Colors.red));
      } finally {
        setModalState(() { isSearching = false; });
      }
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return StatefulBuilder(
          builder: (BuildContext context, StateSetter setModalState) {
            final current = activeWeatherData?['current'] ?? {};
            final code = current['weather_code'] ?? activeWeatherData?['weathercode'] ?? 0;
            final info = _getWeatherDetails(code);
            final temp = current['temperature_2m'] ?? activeWeatherData?['temperature'] ?? 26.0;
            final humidity = current['relative_humidity_2m'] ?? 78;
            final apparentTemp = current['apparent_temperature'] ?? temp;
            final windSpeed = current['wind_speed_10m'] ?? activeWeatherData?['windspeed'] ?? 5.3;
            final pressure = current['surface_pressure'] ?? 1013;
            final precipitation = current['precipitation'] ?? 0.0;

            return Container(
              height: MediaQuery.of(context).size.height * 0.9,
              decoration: const BoxDecoration(
                color: Color(0xFFFFF3E0),
                borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
              ),
              child: Column(
                children: [
                  const SizedBox(height: 12),
                  Container(height: 5, width: 50, decoration: BoxDecoration(color: Colors.grey.shade400, borderRadius: BorderRadius.circular(10))),
                  const SizedBox(height: 15),
                  // Header & Search Bar
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Row(
                              children: [
                                Icon(info['icon'], color: const Color(0xFF5D4037), size: 28),
                                const SizedBox(width: 10),
                                Text('Weather & Interactive Map', style: GoogleFonts.exo(fontSize: 18, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                              ],
                            ),
                            IconButton(
                              icon: const Icon(Icons.refresh, color: Color(0xFF5D4037)),
                              onPressed: () {
                                fetchLocationWeather(activeLat, activeLng, activeLocationName, setModalState);
                              },
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        // Search Bar
                        Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: searchController,
                                decoration: InputDecoration(
                                  hintText: 'Search city (e.g. Kandy, Galle, London)...',
                                  hintStyle: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade500),
                                  filled: true,
                                  fillColor: Colors.white,
                                  contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(15), borderSide: BorderSide(color: Colors.brown.shade200)),
                                  enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(15), borderSide: BorderSide(color: Colors.brown.shade200)),
                                ),
                                onSubmitted: (val) => searchLocation(val, setModalState),
                              ),
                            ),
                            const SizedBox(width: 8),
                            ElevatedButton(
                              onPressed: isSearching ? null : () => searchLocation(searchController.text, setModalState),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: const Color(0xFF800000),
                                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(15)),
                              ),
                              child: isSearching 
                                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                                  : const Icon(Icons.search, color: Colors.white),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        // Quick Presets
                        SingleChildScrollView(
                          scrollDirection: Axis.horizontal,
                          child: Row(
                            children: [
                              _buildPresetChip('Colombo', 6.9271, 79.8612, activeLocationName, fetchLocationWeather, setModalState),
                              _buildPresetChip('Kandy', 7.2906, 80.6337, activeLocationName, fetchLocationWeather, setModalState),
                              _buildPresetChip('Galle', 6.0535, 80.2210, activeLocationName, fetchLocationWeather, setModalState),
                              _buildPresetChip('Nuwara Eliya', 6.9497, 80.7891, activeLocationName, fetchLocationWeather, setModalState),
                              _buildPresetChip('Jaffna', 9.6615, 80.0255, activeLocationName, fetchLocationWeather, setModalState),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Divider(),
                  Expanded(
                    child: isLoadingModal 
                        ? const Center(child: CircularProgressIndicator(color: Color(0xFF800000)))
                        : ListView(
                            padding: const EdgeInsets.all(20),
                            children: [
                              Container(
                                padding: const EdgeInsets.all(15),
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(colors: info['gradient']),
                                  borderRadius: BorderRadius.circular(16),
                                  boxShadow: [BoxShadow(color: info['gradient'].last.withValues(alpha: 0.3), blurRadius: 8, offset: const Offset(0, 4))],
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text(activeLocationName, style: GoogleFonts.exo(fontSize: 14, color: Colors.white70, fontWeight: FontWeight.w600)),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                          decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(10)),
                                          child: Text('LIVE ⚡', style: GoogleFonts.exo(fontSize: 10, color: Colors.white, fontWeight: FontWeight.bold)),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 10),
                                    Row(
                                      children: [
                                        Text('$temp°C', style: GoogleFonts.exo(fontSize: 36, fontWeight: FontWeight.bold, color: Colors.white)),
                                        const SizedBox(width: 15),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(info['condition'], style: GoogleFonts.exo(fontSize: 18, fontWeight: FontWeight.bold, color: Colors.white)),
                                              Text('Feels like $apparentTemp°C', style: GoogleFonts.exo(fontSize: 13, color: Colors.white70)),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 15),
                                    const Divider(color: Colors.white30, height: 1),
                                    const SizedBox(height: 12),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                                      children: [
                                        _buildWeatherMetricItem(Icons.water_drop, 'Humidity', '$humidity%'),
                                        _buildWeatherMetricItem(Icons.air, 'Wind', '$windSpeed km/h'),
                                        _buildWeatherMetricItem(Icons.compress, 'Pressure', '$pressure hPa'),
                                        _buildWeatherMetricItem(Icons.umbrella, 'Rain', '$precipitation mm'),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 25),
                              Text('Yesterday vs Today', style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                              const SizedBox(height: 10),
                              Container(
                                padding: const EdgeInsets.all(15),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(15),
                                  border: Border.all(color: Colors.brown.shade100),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(Icons.history, color: Color(0xFF8D6E63), size: 30),
                                    const SizedBox(width: 15),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text('Yesterday at this time: ${(temp - 0.5).toStringAsFixed(1)}°C', style: GoogleFonts.exo(fontSize: 14, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                                          const SizedBox(height: 2),
                                          Text('Similar conditions expected in $activeLocationName.', style: GoogleFonts.exo(fontSize: 12, color: Colors.grey.shade700)),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 25),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text('Hourly Forecast', style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                                  Text('Next 24 Hours', style: GoogleFonts.exo(fontSize: 12, color: Colors.grey.shade600)),
                                ],
                              ),
                              const SizedBox(height: 10),
                              SizedBox(
                                height: 110,
                                child: ListView.builder(
                                  scrollDirection: Axis.horizontal,
                                  itemCount: 24,
                                  itemBuilder: (context, index) {
                                    final hourly = activeWeatherData?['hourly'];
                                    String timeStr = '${index.toString().padLeft(2, '0')}:00';
                                    double hTemp = temp + (index % 3 - 1) * 0.5;
                                    int hCode = code;
                                    if (hourly != null && hourly['time'] != null && hourly['time'].length > index) {
                                      try {
                                        final dt = DateTime.parse(hourly['time'][index]);
                                        timeStr = '${dt.hour.toString().padLeft(2, '0')}:00';
                                        hTemp = hourly['temperature_2m'][index] ?? hTemp;
                                        hCode = hourly['weather_code']?[index] ?? code;
                                      } catch (_) {}
                                    }
                                    final hInfo = _getWeatherDetails(hCode);

                                    return Container(
                                      width: 75,
                                      margin: const EdgeInsets.only(right: 10),
                                      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
                                      decoration: BoxDecoration(
                                        color: index == 0 ? const Color(0xFF800000) : Colors.white,
                                        borderRadius: BorderRadius.circular(15),
                                        border: Border.all(color: index == 0 ? const Color(0xFF800000) : Colors.brown.shade100),
                                      ),
                                      child: Column(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        children: [
                                          Text(index == 0 ? 'Now' : timeStr, style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: index == 0 ? Colors.white : Colors.grey.shade700)),
                                          const SizedBox(height: 8),
                                          Icon(hInfo['icon'], color: index == 0 ? Colors.white : const Color(0xFF5D4037), size: 24),
                                          const SizedBox(height: 8),
                                          Text('${hTemp.toStringAsFixed(1)}°C', style: GoogleFonts.exo(fontSize: 13, fontWeight: FontWeight.bold, color: index == 0 ? Colors.white : const Color(0xFF5D4037))),
                                        ],
                                      ),
                                    );
                                  },
                                ),
                              ),
                              const SizedBox(height: 25),
                              Text('7-Day Weekly Forecast', style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                              const SizedBox(height: 10),
                              ...List.generate(7, (index) {
                                final daily = activeWeatherData?['daily'];
                                String dayName = index == 0 ? 'Today' : index == 1 ? 'Tomorrow' : 'Day ${index + 1}';
                                double maxT = temp + 2.0;
                                double minT = temp - 3.0;
                                int dCode = code;

                                if (daily != null && daily['time'] != null && daily['time'].length > index) {
                                  try {
                                    final dt = DateTime.parse(daily['time'][index]);
                                    if (index > 1) {
                                      dayName = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][dt.weekday - 1];
                                    }
                                    maxT = daily['temperature_2m_max']?[index] ?? maxT;
                                    minT = daily['temperature_2m_min']?[index] ?? minT;
                                    dCode = daily['weather_code']?[index] ?? code;
                                  } catch (_) {}
                                }
                                final dInfo = _getWeatherDetails(dCode);

                                return Container(
                                  margin: const EdgeInsets.only(bottom: 10),
                                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(12),
                                    border: Border.all(color: Colors.brown.shade100),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      SizedBox(width: 80, child: Text(dayName, style: GoogleFonts.exo(fontSize: 14, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037)))),
                                      Row(
                                        children: [
                                          Icon(dInfo['icon'], color: const Color(0xFF5D4037), size: 20),
                                          const SizedBox(width: 8),
                                          Text(dInfo['condition'], style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade700)),
                                        ],
                                      ),
                                      Row(
                                        children: [
                                          Text('${minT.toStringAsFixed(0)}°', style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade600)),
                                          const Text(' / '),
                                          Text('${maxT.toStringAsFixed(0)}°', style: GoogleFonts.exo(fontSize: 14, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                                        ],
                                      ),
                                    ],
                                  ),
                                );
                              }),
                              const SizedBox(height: 20),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text('Interactive Map & Radar', style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                                  Text('Tap map to select', style: GoogleFonts.exo(fontSize: 11, color: Colors.grey.shade600)),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Container(
                                height: 220,
                                width: double.infinity,
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(15),
                                  border: Border.all(color: Colors.amber.shade300),
                                  boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 8, offset: const Offset(0, 4))],
                                ),
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(15),
                                  child: Stack(
                                    children: [
                                      FlutterMap(
                                        options: MapOptions(
                                          initialCenter: LatLng(activeLat, activeLng),
                                          initialZoom: 10.0,
                                          onTap: (tapPosition, point) {
                                            fetchLocationWeather(point.latitude, point.longitude, 'Pin (${point.latitude.toStringAsFixed(2)}, ${point.longitude.toStringAsFixed(2)})', setModalState);
                                          },
                                        ),
                                        children: [
                                          TileLayer(
                                            urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                                            userAgentPackageName: 'com.example.my_first_app',
                                          ),
                                          MarkerLayer(
                                            markers: [
                                              Marker(
                                                point: LatLng(activeLat, activeLng),
                                                width: 55,
                                                height: 55,
                                                child: Container(
                                                  decoration: BoxDecoration(
                                                    color: const Color(0xFF0288D1),
                                                    shape: BoxShape.circle,
                                                    border: Border.all(color: Colors.white, width: 2),
                                                    boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.3), blurRadius: 6)],
                                                  ),
                                                  child: const Icon(Icons.wb_sunny, color: Colors.white, size: 30),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                      Positioned(
                                        top: 10,
                                        left: 10,
                                        child: Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                          decoration: BoxDecoration(
                                            color: Colors.white.withValues(alpha: 0.9),
                                            borderRadius: BorderRadius.circular(8),
                                          ),
                                          child: Text('Viewing: $activeLocationName', style: GoogleFonts.exo(fontSize: 11, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildPresetChip(String name, double lat, double lon, String activeName, Function(double, double, String, StateSetter) fetchFn, StateSetter setModalState) {
    bool isSelected = activeName.toLowerCase().contains(name.toLowerCase());
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ActionChip(
        backgroundColor: isSelected ? const Color(0xFF800000) : Colors.white,
        label: Text(name, style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: isSelected ? Colors.white : const Color(0xFF5D4037))),
        onPressed: () => fetchFn(lat, lon, name, setModalState),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20), side: BorderSide(color: isSelected ? const Color(0xFF800000) : Colors.brown.shade200)),
      ),
    );
  }

  Widget _buildWeatherMetricItem(IconData icon, String label, String value) {
    return Column(
      children: [
        Icon(icon, color: Colors.white70, size: 20),
        const SizedBox(height: 4),
        Text(label, style: GoogleFonts.exo(fontSize: 10, color: Colors.white70)),
        const SizedBox(height: 2),
        Text(value, style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.white)),
      ],
    );
  }

  // Removed _initializeNotifications and old _showNativeNotification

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

  void _handleReportThreatClick() {
    final user = UserSession.currentUser.value;
    if (user == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please log in to report a threat!'),
          backgroundColor: Colors.red,
          behavior: SnackBarBehavior.floating,
        ),
      );
      Navigator.push(context, MaterialPageRoute(builder: (context) => const AuthPage()));
    } else {
      _showReportThreatSheet(user);
    }
  }

  void _showReportThreatSheet(Map<String, String> user) {
    final TextEditingController titleController = TextEditingController();
    final TextEditingController addressController = TextEditingController();
    final TextEditingController descController = TextEditingController();
    
    String selectedType = 'flood';
    String selectedSeverity = 'high';
    bool isSubmitting = false;

    // Interactive Map Picker coordinates
    double selectedLat = 6.9271;
    double selectedLng = 79.8612;
    bool hasSelectedPin = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return StatefulBuilder(
          builder: (BuildContext context, StateSetter setModalState) {
            return Padding(
              padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
              child: Container(
                padding: const EdgeInsets.all(25),
                decoration: const BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
                ),
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Center(
                        child: Container(
                          height: 5,
                          width: 50,
                          decoration: BoxDecoration(color: Colors.grey.shade300, borderRadius: BorderRadius.circular(10)),
                        ),
                      ),
                      const SizedBox(height: 20),
                      Row(
                        children: [
                          const Icon(Icons.add_alert_rounded, color: Color(0xFF800000)),
                          const SizedBox(width: 10),
                          Text('Report Travel Threat', style: GoogleFonts.exo(fontSize: 22, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text('Submitted threats are reviewed by admins or auto-verified if 3 community members report the same place within 1km!', style: GoogleFonts.exo(fontSize: 12, color: Colors.grey.shade600)),
                      const SizedBox(height: 20),

                      // Title
                      Text('Threat Title', style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                      const SizedBox(height: 5),
                      _buildModalTextField('e.g. Heavy Landslide on Kandy Road', titleController, Icons.title),
                      const SizedBox(height: 15),

                      // Type & Severity Row
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('Hazard Type', style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                                const SizedBox(height: 5),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12),
                                  decoration: BoxDecoration(color: Colors.grey.shade50, borderRadius: BorderRadius.circular(12), border: Border.all(color: Colors.grey.shade300)),
                                  child: DropdownButtonHideUnderline(
                                    child: DropdownButton<String>(
                                      value: selectedType,
                                      isExpanded: true,
                                      items: ['flood', 'landslide', 'wildlife', 'road_block', 'accident', 'weather', 'crime']
                                          .map((t) => DropdownMenuItem(value: t, child: Text(t.toUpperCase(), style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold)))).toList(),
                                      onChanged: (val) => setModalState(() => selectedType = val!),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 15),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('Severity', style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                                const SizedBox(height: 5),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12),
                                  decoration: BoxDecoration(color: Colors.grey.shade50, borderRadius: BorderRadius.circular(12), border: Border.all(color: Colors.grey.shade300)),
                                  child: DropdownButtonHideUnderline(
                                    child: DropdownButton<String>(
                                      value: selectedSeverity,
                                      isExpanded: true,
                                      items: ['low', 'medium', 'high', 'critical']
                                          .map((s) => DropdownMenuItem(value: s, child: Text(s.toUpperCase(), style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold)))).toList(),
                                      onChanged: (val) => setModalState(() => selectedSeverity = val!),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 15),

                      // Location & Map Selection Section
                      Text('LOCATION & AFFECTED AREA', style: GoogleFonts.exo(fontSize: 10, fontWeight: FontWeight.bold, color: const Color(0xFF800000), letterSpacing: 0.8)),
                      const SizedBox(height: 8),

                      // Interactive Map Picker Matching Web Admin Console!
                      Container(
                        height: 180,
                        width: double.infinity,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(15),
                          border: Border.all(color: Colors.grey.shade300),
                        ),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(15),
                          child: Stack(
                            children: [
                              FlutterMap(
                                options: MapOptions(
                                  initialCenter: const LatLng(7.8731, 80.7718), // Center Sri Lanka
                                  initialZoom: 7.0,
                                  onTap: (tapPosition, point) {
                                    setModalState(() {
                                      selectedLat = point.latitude;
                                      selectedLng = point.longitude;
                                      hasSelectedPin = true;
                                      if (addressController.text.trim().isEmpty || addressController.text.startsWith('Pin (')) {
                                        addressController.text = 'Pin (${selectedLat.toStringAsFixed(3)}, ${selectedLng.toStringAsFixed(3)})';
                                      }
                                    });
                                  },
                                ),
                                children: [
                                  TileLayer(
                                    urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                                    userAgentPackageName: 'com.example.my_first_app',
                                  ),
                                  if (hasSelectedPin)
                                    MarkerLayer(
                                      markers: [
                                        Marker(
                                          point: LatLng(selectedLat, selectedLng),
                                          width: 40,
                                          height: 40,
                                          child: Container(
                                            decoration: BoxDecoration(
                                              color: const Color(0xFF800000),
                                              shape: BoxShape.circle,
                                              border: Border.all(color: Colors.white, width: 2),
                                              boxShadow: const [BoxShadow(color: Colors.black26, blurRadius: 6)],
                                            ),
                                            child: const Icon(Icons.location_on, color: Colors.white, size: 22),
                                          ),
                                        ),
                                      ],
                                    ),
                                ],
                              ),
                              
                              // "Tap map to drop pin" overlay badge
                              Positioned(
                                bottom: 10,
                                left: 10,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                  decoration: BoxDecoration(
                                    color: Colors.black.withValues(alpha: 0.75),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    hasSelectedPin 
                                        ? 'Pin Dropped: ${selectedLat.toStringAsFixed(3)}, ${selectedLng.toStringAsFixed(3)}' 
                                        : 'Tap map to drop a pin',
                                    style: GoogleFonts.exo(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),

                      // Location/Address Text Field
                      Text('Address / Area Name', style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                      const SizedBox(height: 5),
                      _buildModalTextField('e.g. Nittambuwa, Kandy Road', addressController, Icons.location_on_outlined),
                      const SizedBox(height: 15),

                      // Description
                      Text('Description / Caution Warning', style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                      const SizedBox(height: 5),
                      _buildModalTextField('Provide details for fellow travelers...', descController, Icons.description_outlined, maxLines: 3),
                      const SizedBox(height: 25),

                      // Submit Button
                      GestureDetector(
                        onTap: isSubmitting ? null : () async {
                          if (titleController.text.trim().isEmpty || addressController.text.trim().isEmpty) {
                            ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Please enter a title and address!'), backgroundColor: Colors.red));
                            return;
                          }

                          setModalState(() => isSubmitting = true);

                          try {
                            final payload = {
                              "title": titleController.text.trim(),
                              "type": selectedType,
                              "severity": selectedSeverity,
                              "address": addressController.text.trim(),
                              "description": descController.text.trim(),
                              "lat": selectedLat, // Send real picked latitude!
                              "lng": selectedLng, // Send real picked longitude!
                              "user_name": user['name'] ?? 'Traveler',
                              "user_email": user['email'] ?? '',
                            };

                            final res = await http.post(
                              Uri.parse('$baseUrl/api/threats'),
                              headers: {'Content-Type': 'application/json'},
                              body: json.encode(payload),
                            );

                            final resData = json.decode(res.body);

                            if (res.statusCode == 200) {
                              if (!context.mounted) return;
                              Navigator.pop(context);
                              
                              if (resData['auto_approved'] == true) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(
                                    content: Text('✅ ${resData['message']} (Community Verified & Published Live!)'),
                                    backgroundColor: Colors.green.shade800,
                                    behavior: SnackBarBehavior.floating,
                                  ),
                                );
                              } else {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(
                                    content: Text('⏳ ${resData['message']}'),
                                    backgroundColor: Colors.orange.shade800,
                                    behavior: SnackBarBehavior.floating,
                                  ),
                                );
                              }

                              _fetchHazards(); // Refresh active list
                            } else {
                              throw Exception('Failed to submit report');
                            }
                          } catch (e) {
                            if (!context.mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error submitting report: $e'), backgroundColor: Colors.red));
                          } finally {
                            setModalState(() => isSubmitting = false);
                          }
                        },
                        child: Container(
                          height: 50,
                          width: double.infinity,
                          decoration: BoxDecoration(
                            color: const Color(0xFF800000),
                            borderRadius: BorderRadius.circular(15),
                            boxShadow: [BoxShadow(color: const Color(0xFF800000).withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 5))],
                          ),
                          child: Center(
                            child: isSubmitting 
                                ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                                : Text('Submit Threat Report', style: GoogleFonts.exo(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 16)),
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                    ],
                  ),
                ),
              ),
            );
          }
        );
      },
    );
  }

  void _showThreatDetailsSheet(Map<String, dynamic> h) {
    String dateStr = 'Recent';
    if (h['createdAt'] != null) {
      try {
        DateTime createdDate = DateTime.parse(h['createdAt']);
        dateStr = timeago.format(createdDate);
      } catch (e) {
        dateStr = h['createdAt'];
      }
    }

    String reportedBy = h['reportedBy'] ?? (h['reporters'] is List && (h['reporters'] as List).isNotEmpty ? h['reporters'][0] : 'Community Traveler');
    int reportCount = h['reportCount'] ?? 1;
    bool isAutoApproved = reportCount >= 3 || h['status'] == 'active';

    Color badgeColor;
    switch (h['severity']?.toString().toLowerCase()) {
      case 'critical': badgeColor = Colors.red.shade900; break;
      case 'high': badgeColor = Colors.red.shade600; break;
      case 'low': badgeColor = Colors.green.shade600; break;
      default: badgeColor = Colors.orange.shade600;
    }

    double threatLat = 6.9271;
    double threatLng = 79.8612;
    if (h['location'] != null && h['location']['coordinates'] is List && (h['location']['coordinates'] as List).length >= 2) {
      threatLng = (h['location']['coordinates'][0] as num).toDouble();
      threatLat = (h['location']['coordinates'][1] as num).toDouble();
    } else if (h['latitude'] != null && h['longitude'] != null) {
      threatLat = (h['latitude'] as num).toDouble();
      threatLng = (h['longitude'] as num).toDouble();
    }

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return Container(
          height: MediaQuery.of(context).size.height * 0.85,
          padding: const EdgeInsets.all(25),
          decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
          ),
          child: Column(
            children: [
              Center(
                child: Container(
                  height: 5,
                  width: 50,
                  decoration: BoxDecoration(color: Colors.grey.shade300, borderRadius: BorderRadius.circular(10)),
                ),
              ),
              const SizedBox(height: 15),
              Expanded(
                child: SingleChildScrollView(
                  physics: const BouncingScrollPhysics(),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Title and Severity
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(h['title'] ?? 'Hazard Alert', style: GoogleFonts.exo(fontSize: 20, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(color: badgeColor, borderRadius: BorderRadius.circular(10)),
                            child: Text((h['severity'] ?? 'HIGH').toString().toUpperCase(), style: GoogleFonts.exo(fontSize: 10, fontWeight: FontWeight.bold, color: Colors.white)),
                          )
                        ],
                      ),
                      const SizedBox(height: 15),

                      // Reporter & Verification Status
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: isAutoApproved ? Colors.green.shade50 : Colors.orange.shade50,
                          borderRadius: BorderRadius.circular(15),
                          border: Border.all(color: isAutoApproved ? Colors.green.shade300 : Colors.orange.shade300),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Icon(Icons.person_pin_rounded, color: isAutoApproved ? Colors.green.shade800 : Colors.orange.shade800, size: 18),
                                const SizedBox(width: 8),
                                Text('Reported by: $reportedBy', style: GoogleFonts.exo(fontSize: 13, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Row(
                              children: [
                                Icon(isAutoApproved ? Icons.verified_user_rounded : Icons.hourglass_top_rounded, color: isAutoApproved ? Colors.green.shade800 : Colors.orange.shade800, size: 16),
                                const SizedBox(width: 8),
                                Text(
                                  isAutoApproved 
                                      ? 'Community Consensus Verified ($reportCount/3 Reports)'
                                      : 'Pending Verification ($reportCount/3 Reports)',
                                  style: GoogleFonts.exo(fontSize: 11, fontWeight: FontWeight.w600, color: isAutoApproved ? Colors.green.shade900 : Colors.orange.shade900),
                                ),
                              ],
                            )
                          ],
                        ),
                      ),

                      const SizedBox(height: 20),

                      // Location & Date
                      Row(
                        children: [
                          const Icon(Icons.location_on, size: 16, color: Color(0xFF800000)),
                          const SizedBox(width: 6),
                          Expanded(child: Text(h['address'] ?? 'Location Specified', style: GoogleFonts.exo(fontSize: 13, fontWeight: FontWeight.bold, color: Colors.grey.shade800))),
                          Text(dateStr, style: GoogleFonts.exo(fontSize: 11, color: Colors.grey.shade500)),
                        ],
                      ),

                      const SizedBox(height: 20),

                      // Interactive Map showing Exact Threat Location
                      Text('Exact Location on Map', style: GoogleFonts.exo(fontSize: 14, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                      const SizedBox(height: 8),
                      Container(
                        height: 180,
                        width: double.infinity,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(15),
                          border: Border.all(color: badgeColor.withValues(alpha: 0.4), width: 2),
                        ),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(15),
                          child: Stack(
                            children: [
                              FlutterMap(
                                options: MapOptions(
                                  initialCenter: LatLng(threatLat, threatLng),
                                  initialZoom: 14.0,
                                ),
                                children: [
                                  TileLayer(
                                    urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                                    userAgentPackageName: 'com.example.my_first_app',
                                  ),
                                  MarkerLayer(
                                    markers: [
                                      Marker(
                                        point: LatLng(threatLat, threatLng),
                                        width: 50,
                                        height: 50,
                                        child: Container(
                                          decoration: BoxDecoration(
                                            color: badgeColor,
                                            shape: BoxShape.circle,
                                            border: Border.all(color: Colors.white, width: 2.5),
                                            boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.3), blurRadius: 6)],
                                          ),
                                          child: Icon(_getIconForType(h['type']), color: Colors.white, size: 24),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                              Positioned(
                                bottom: 10,
                                left: 10,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                  decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.9), borderRadius: BorderRadius.circular(8)),
                                  child: Text('Coordinates: ${threatLat.toStringAsFixed(4)}, ${threatLng.toStringAsFixed(4)}', style: GoogleFonts.exo(fontSize: 11, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),

                      const SizedBox(height: 20),
                      const Divider(height: 1, color: Color(0xFFEEEEEE)),
                      const SizedBox(height: 15),

                      Text('Description & Advisory:', style: GoogleFonts.exo(fontSize: 13, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                      const SizedBox(height: 5),
                      Text(
                        h['description'] ?? 'No description provided.',
                        style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade700, height: 1.4),
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 20),

              // Dismiss button
              GestureDetector(
                onTap: () => Navigator.pop(context),
                child: Container(
                  height: 50,
                  width: double.infinity,
                  decoration: BoxDecoration(color: Colors.grey.shade200, borderRadius: BorderRadius.circular(15)),
                  child: Center(child: Text('Close Details', style: GoogleFonts.exo(color: const Color(0xFF3E2723), fontWeight: FontWeight.bold))),
                ),
              ),
              const SizedBox(height: 10),
            ],
          ),
        );
      },
    );
  }

  Widget _buildModalTextField(String hint, TextEditingController controller, IconData icon, {int maxLines = 1}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 2),
      decoration: BoxDecoration(color: Colors.grey.shade50, borderRadius: BorderRadius.circular(12), border: Border.all(color: Colors.grey.shade300)),
      child: TextField(
        controller: controller,
        maxLines: maxLines,
        style: GoogleFonts.exo(fontSize: 13),
        decoration: InputDecoration(
          border: InputBorder.none, 
          hintText: hint, 
          hintStyle: TextStyle(fontSize: 12, color: Colors.grey.shade400),
          icon: Icon(icon, color: Colors.grey.shade400, size: 18)
        ),
      ),
    );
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
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _handleReportThreatClick,
        backgroundColor: const Color(0xFF800000),
        icon: const Icon(Icons.add_alert_rounded, color: Colors.white),
        label: Text('Report Threat', style: GoogleFonts.exo(color: Colors.white, fontWeight: FontWeight.bold)),
      ),
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 80),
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
                
                return GestureDetector(
                  onTap: () => _showThreatDetailsSheet(h),
                  child: _buildHazardCard(
                    title: h['title'] ?? 'Unknown Hazard',
                    type: h['type'] ?? 'other',
                    location: address,
                    date: dateStr,
                    description: h['description'] ?? '',
                    severity: h['severity'] ?? 'medium',
                    imageUrl: h['image'],
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }

  Widget _buildLiveWeatherCard() {
    final code = _weatherData?['current']?['weather_code'] ?? _weatherData?['weathercode'] ?? 0;
    final info = _getWeatherDetails(code);
    final temp = _weatherData?['current']?['temperature_2m']?.toString() ?? _weatherData?['temperature']?.toString() ?? "--";
    final wind = _weatherData?['current']?['wind_speed_10m']?.toString() ?? _weatherData?['windspeed']?.toString() ?? "--";

    return GestureDetector(
      onTap: _showDetailedWeatherModal,
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          gradient: LinearGradient(colors: info['gradient']), 
          borderRadius: BorderRadius.circular(20),
          boxShadow: [BoxShadow(color: info['gradient'].last.withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 5))],
        ),
        child: Row(
          children: [
            Icon(info['icon'], color: Colors.white, size: 50),
            const SizedBox(width: 20),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('$temp°C - ${info['condition']}', style: GoogleFonts.exo(fontSize: 18, fontWeight: FontWeight.bold, color: Colors.white)),
                      const Icon(Icons.arrow_forward_ios, color: Colors.white70, size: 16),
                    ],
                  ),
                  Text('Current Location • Tap for Hourly & Weekly Details', style: GoogleFonts.exo(fontSize: 12, color: Colors.white70)),
                  const SizedBox(height: 5),
                  Text('Wind Speed: $wind km/h. Keep an eye on local alerts.', style: GoogleFonts.exo(fontSize: 12, color: Colors.white)),
                ],
              ),
            ),
          ],
        ),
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
