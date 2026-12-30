import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:google_fonts/google_fonts.dart';
import 'dart:async'; // Added Timer for auto-sync
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:socket_io_client/socket_io_client.dart' as IO;
import 'package:flutter_map/flutter_map.dart'; // Interactive OpenStreetMap
import 'package:latlong2/latlong.dart';
import '../threats/threats_page.dart';
import '../auth/auth_page.dart';
import '../../services/user_session.dart';

class HomeContent extends StatefulWidget {
  final VoidCallback? onNavigateToRoute;
  const HomeContent({super.key, this.onNavigateToRoute});

  @override
  State<HomeContent> createState() => _HomeContentState();
}

class _HomeContentState extends State<HomeContent> {
  final MapController _homeMapController = MapController();
  List<dynamic> _allPicks = [];
  List<dynamic> _monthlyPicks = [];
  List<dynamic> _categories = [];
  List<dynamic> _mapHazards = [];
  bool _isLoadingPicks = true;
  bool _isLoadingCategories = true;
  
  Timer? _realtimeTimer;
  late IO.Socket _socket;

  String get baseUrl {
    if (kIsWeb) return 'http://127.0.0.1:8000';
    return Platform.isAndroid ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000';
  }

  @override
  void initState() {
    super.initState();
    _fetchTopPicks();
    _fetchCategories();
    _fetchHazards();
    _initSocket();
    
    // Real-time synchronization timer every 2 seconds for ultra-snappy live sync with MongoDB Atlas Admin Dashboard!
    _realtimeTimer = Timer.periodic(const Duration(seconds: 2), (_) {
      if (mounted) {
        _fetchTopPicks();
        _fetchCategories();
        _fetchHazards();
      }
    });
  }

  Future<void> _fetchHazards() async {
    try {
      final response = await http.get(Uri.parse('$baseUrl/api/threats'));
      if (response.statusCode == 200) {
        if (mounted) {
          final data = json.decode(response.body);
          setState(() {
            if (data is List) {
              _mapHazards = data.where((t) => t['status'] == 'active').toList();
            } else if (data['items'] != null) {
              final List items = data['items'];
              _mapHazards = items.where((t) => t['status'] == 'active').toList();
            }
          });
        }
      }
    } catch (e) {
      debugPrint("Error fetching map hazards: $e");
    }
  }

  void _initSocket() {
    try {
      _socket = IO.io(baseUrl, <String, dynamic>{
        'transports': ['websocket', 'polling'],
        'autoConnect': true,
      });

      _socket.onConnect((_) {
        debugPrint('Home Page connected to real-time Socket.IO server');
      });

      // Listen to live events emitted when admin edits places or categories on web
      _socket.on('places:updated', (_) {
        if (mounted) _fetchTopPicks();
      });

      _socket.on('categories:updated', (_) {
        if (mounted) _fetchCategories();
      });
    } catch (e) {
      debugPrint("Socket.IO init error: $e");
    }
  }

  @override
  void dispose() {
    _realtimeTimer?.cancel();
    try {
      _socket.disconnect();
      _socket.dispose();
    } catch (e) {
      debugPrint("Socket cleanup error: $e");
    }
    super.dispose();
  }

  Future<void> _fetchCategories() async {
    try {
      final response = await http.get(Uri.parse('$baseUrl/api/categories'));
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            _categories = json.decode(response.body);
            _isLoadingCategories = false;
          });
        }
      } else {
        throw Exception('Failed to load categories');
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoadingCategories = false;
        });
      }
    }
  }

  Future<void> _fetchTopPicks() async {
    try {
      // Fetch all active places from MongoDB Atlas
      final response = await http.get(Uri.parse('$baseUrl/api/picks'));
      if (response.statusCode == 200) {
        if (mounted) {
          final List<dynamic> data = json.decode(response.body);
          setState(() {
            _allPicks = data;
            // Filter places that strictly have 'isMonthlyPick' set to true in MongoDB by Admin
            _monthlyPicks = data.where((p) => p['isMonthlyPick'] == true).toList();
            _isLoadingPicks = false;
          });
        }
      } else {
        throw Exception('Failed to load picks');
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoadingPicks = false;
        });
      }
    }
  }

  void _showMorePlacesSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return Container(
          height: MediaQuery.of(context).size.height * 0.7,
          padding: const EdgeInsets.all(25),
          decoration: const BoxDecoration(
            color: Color(0xFFFAF7F2), // Light cream background from screenshot
            borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
          ),
          child: Column(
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
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('SRI LANKA DISCOVERY', style: GoogleFonts.exo(fontSize: 10, fontWeight: FontWeight.bold, color: const Color(0xFF800000), letterSpacing: 1.2)),
                      const SizedBox(height: 5),
                      Text('More places to visit', style: GoogleFonts.exo(fontSize: 22, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                    ],
                  ),
                  GestureDetector(
                    onTap: () => Navigator.pop(context),
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(color: Colors.brown.shade50, borderRadius: BorderRadius.circular(10)),
                      child: const Icon(Icons.close, size: 18, color: Color(0xFF3E2723)),
                    ),
                  )
                ],
              ),
              const SizedBox(height: 10),
              Text('All curated destinations for your Sri Lanka itinerary.', style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade600)),
              const SizedBox(height: 20),
              
              Expanded(
                child: _isLoadingPicks
                  ? const Center(child: CircularProgressIndicator())
                  : ListView(
                      physics: const BouncingScrollPhysics(),
                      // Render ALL places from MongoDB Atlas when View More is clicked!
                      children: _allPicks.map((pick) => _buildMorePlaceCard(
                        tag: pick['tag'],
                        title: pick['title'],
                        subtitle: pick['subtitle'],
                        imageUrl: pick['image'],
                      )).toList(),
                    ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildHomeLiveMap() {
    return Container(
      height: 420,
      width: double.infinity,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(35),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 20,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(35),
        child: Stack(
          children: [
            FlutterMap(
              mapController: _homeMapController,
              options: const MapOptions(
                initialCenter: LatLng(7.8731, 80.7718), // Center of Sri Lanka
                initialZoom: 7.2,
              ),
              children: [
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'com.example.my_first_app',
                ),
                MarkerLayer(
                  markers: _mapHazards.map((h) {
                    double lat = 7.8731;
                    double lng = 80.7718;
                    
                    if (h['location'] != null && h['location']['coordinates'] != null) {
                      List coords = h['location']['coordinates'];
                      if (coords.length >= 2) {
                        lng = (coords[0] as num).toDouble();
                        lat = (coords[1] as num).toDouble();
                      }
                    } else if (h['lat'] != null && h['lng'] != null) {
                      lat = (h['lat'] as num).toDouble();
                      lng = (h['lng'] as num).toDouble();
                    }

                    Color severityColor = Colors.orange.shade700;
                    String severity = (h['severity'] ?? '').toString().toLowerCase();
                    if (severity == 'high' || severity == 'critical') {
                      severityColor = Colors.red.shade700;
                    } else if (severity == 'low') {
                      severityColor = Colors.amber.shade700;
                    }

                    return Marker(
                      point: LatLng(lat, lng),
                      width: 45,
                      height: 45,
                      child: GestureDetector(
                        onTap: () {
                          // Tap on threat pin navigates to ThreatsPage!
                          Navigator.push(
                            context,
                            MaterialPageRoute(builder: (context) => const ThreatsPage()),
                          );
                        },
                        child: Container(
                          decoration: BoxDecoration(
                            color: severityColor,
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white, width: 2.5),
                            boxShadow: [
                              BoxShadow(color: severityColor.withValues(alpha: 0.4), blurRadius: 10, offset: const Offset(0, 4))
                            ],
                          ),
                          child: const Icon(Icons.warning_amber_rounded, color: Colors.white, size: 22),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ),

            // Zoom In / Zoom Out Controls (Top Left)
            Positioned(
              top: 15,
              left: 15,
              child: Column(
                children: [
                  GestureDetector(
                    onTap: () {
                      _homeMapController.move(_homeMapController.camera.center, _homeMapController.camera.zoom + 1);
                    },
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.15), blurRadius: 6, offset: const Offset(0, 2))],
                      ),
                      child: const Icon(Icons.add, color: Color(0xFF3E2723), size: 18),
                    ),
                  ),
                  const SizedBox(height: 8),
                  GestureDetector(
                    onTap: () {
                      _homeMapController.move(_homeMapController.camera.center, _homeMapController.camera.zoom - 1);
                    },
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(10),
                        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.15), blurRadius: 6, offset: const Offset(0, 2))],
                      ),
                      child: const Icon(Icons.remove, color: Color(0xFF3E2723), size: 18),
                    ),
                  ),
                ],
              ),
            ),

            // Map Legend overlay matching Web Admin Dashboard!
            Positioned(
              bottom: 15,
              left: 15,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.92),
                  borderRadius: BorderRadius.circular(15),
                  boxShadow: [
                    BoxShadow(color: Colors.black.withValues(alpha: 0.1), blurRadius: 10, offset: const Offset(0, 4)),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text('MAP LEGEND', style: GoogleFonts.exo(fontSize: 9, fontWeight: FontWeight.bold, color: Colors.grey.shade600, letterSpacing: 0.8)),
                    const SizedBox(height: 6),
                    _buildLegendDot(Colors.red.shade700, 'Critical / High Threat'),
                    const SizedBox(height: 4),
                    _buildLegendDot(Colors.orange.shade700, 'Medium Threat'),
                    const SizedBox(height: 4),
                    _buildLegendDot(Colors.amber.shade700, 'Low Threat'),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLegendDot(Color color, String label) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 6),
        Text(label, style: GoogleFonts.exo(fontSize: 10, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
      ],
    );
  }

  Widget _buildQuickAction(BuildContext context, IconData icon, String label, Color color, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Column(
        children: [
          Container(
            height: 60,
            width: 60,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: color.withValues(alpha: 0.3)),
            ),
            child: Icon(icon, color: color, size: 28),
          ),
          const SizedBox(height: 8),
          Text(
            label,
            style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037)),
          ),
        ],
      ),
    );
  }

  Widget _buildTopPickCard({required String tag, required String title, required String subtitle, required String imageUrl}) {
    // High quality fallback image in case CloudFront blocks Android emulator user-agent
    final String safeImage = imageUrl.isNotEmpty 
        ? imageUrl 
        : 'https://images.unsplash.com/photo-1596422846543-74c6ca7f4a21?auto=format&fit=crop&q=80&w=600';

    return Container(
      width: 200,
      margin: const EdgeInsets.only(right: 15, bottom: 5),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.grey.shade200),
        boxShadow: [
          BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 10, offset: const Offset(0, 5))
        ]
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            flex: 6,
            child: Stack(
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
                  child: Image.network(
                    safeImage,
                    width: double.infinity,
                    height: double.infinity,
                    fit: BoxFit.cover,
                    errorBuilder: (context, error, stackTrace) => Container(
                      width: double.infinity,
                      decoration: const BoxDecoration(
                        image: DecorationImage(
                          image: NetworkImage('https://images.unsplash.com/photo-1596422846543-74c6ca7f4a21?auto=format&fit=crop&q=80&w=600'),
                          fit: BoxFit.cover,
                        ),
                      ),
                    ),
                  ),
                ),
                Positioned(
                  top: 10,
                  left: 10,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(8)),
                    child: Text(tag, style: GoogleFonts.exo(fontSize: 9, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                  ),
                )
              ],
            ),
          ),
          Expanded(
            flex: 4,
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(child: Text(title, style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723)), maxLines: 1, overflow: TextOverflow.ellipsis)),
                      const Icon(Icons.arrow_outward_rounded, size: 16, color: Color(0xFF800000)),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(subtitle, style: GoogleFonts.exo(fontSize: 11, color: Colors.grey.shade600), maxLines: 1, overflow: TextOverflow.ellipsis),
                ],
              ),
            ),
          )
        ],
      ),
    );
  }

  Widget _buildMorePlaceCard({required String tag, required String title, required String subtitle, required String imageUrl}) {
    return Container(
      margin: const EdgeInsets.only(bottom: 15),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: Colors.brown.shade100, width: 1),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.02), blurRadius: 10, offset: const Offset(0, 5))],
      ),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(15),
            child: Image.network(
              imageUrl, 
              width: 80, 
              height: 80, 
              fit: BoxFit.cover,
              errorBuilder: (context, error, stackTrace) => Container(
                width: 80,
                height: 80,
                color: Colors.grey.shade200,
              ),
            ),
          ),
          const SizedBox(width: 15),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(tag, style: GoogleFonts.exo(fontSize: 10, fontWeight: FontWeight.bold, color: const Color(0xFF800000), letterSpacing: 0.5)),
                const SizedBox(height: 4),
                Text(title, style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723))),
                const SizedBox(height: 4),
                Text(subtitle, style: GoogleFonts.exo(fontSize: 12, color: Colors.grey.shade600), maxLines: 2, overflow: TextOverflow.ellipsis),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCategoryGridItem({required String title, required String subtitle, required String imageUrl, required Color bgColor}) {
    return GestureDetector(
      onTap: () {},
      child: Container(
        decoration: BoxDecoration(
          color: bgColor,
          borderRadius: BorderRadius.circular(15),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.03), blurRadius: 5, offset: const Offset(0, 3))],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              flex: 5,
              child: ClipRRect(
                borderRadius: const BorderRadius.vertical(top: Radius.circular(15)),
                child: Image.network(
                  imageUrl,
                  width: double.infinity,
                  fit: BoxFit.cover,
                  errorBuilder: (context, error, stackTrace) => Container(color: Colors.grey.shade300),
                ),
              ),
            ),
            Expanded(
              flex: 4,
              child: Padding(
                padding: const EdgeInsets.all(8.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(title, style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                        const Icon(Icons.arrow_outward_rounded, size: 10, color: Color(0xFF5D4037)),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(subtitle, style: GoogleFonts.exo(fontSize: 9, color: const Color(0xFF5D4037)), maxLines: 1, overflow: TextOverflow.ellipsis),
                  ],
                ),
              ),
            )
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Dynamic Month Name calculation!
    final List<String> monthNames = [
      'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
      'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
    ];
    final String currentMonthName = monthNames[DateTime.now().month - 1];
    final String currentMonthFormatted = currentMonthName[0] + currentMonthName.substring(1).toLowerCase();

    return ValueListenableBuilder<Map<String, String>?>(
      valueListenable: UserSession.currentUser,
      builder: (context, user, child) {
        String greetingName = user != null ? user['name']!.split(' ')[0] : 'Traveler';
        
        return SingleChildScrollView(
          physics: const BouncingScrollPhysics(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Elegant Header Section with Overlapping Search
              Stack(
            clipBehavior: Clip.none,
            alignment: Alignment.center,
            children: [
              // 1. Main Maroon Gradient Header
              Container(
                width: double.infinity,
                padding: const EdgeInsets.fromLTRB(15, 60, 0, 70), 
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Color(0xFF800000), Color(0xFFC62828), Color(0xFFE53935)], // Lighter, vibrant Ruby-Maroon Gradient
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.only(
                    bottomLeft: Radius.circular(45),
                    bottomRight: Radius.circular(45),
                  ),
                ),
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    // Right Side Hero Image (Larger Dancer Image)
                    Positioned(
                      right: -25,
                      top: -35,
                      bottom: -65,
                      child: Image.asset(
                        'assets/dancer.png',
                        fit: BoxFit.fitHeight, // Use fitHeight to maximize size
                        errorBuilder: (context, error, stackTrace) => const SizedBox.shrink(),
                      ),
                    ),
                    // Left Branding Content
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const SizedBox(height: 20),
                        // Small Ceylon Path Text
                        Text(
                          'Ceylon Path',
                          style: GoogleFonts.exo(
                            color: Colors.white.withValues(alpha: 0.9),
                            fontSize: 18,
                            fontWeight: FontWeight.bold,
                            letterSpacing: 0.5,
                          ),
                        ),
                        // Large Ayubowan Text
                        Text(
                          'Ayubowan...',
                          style: GoogleFonts.exo(
                            color: Colors.white,
                            fontSize: 44, // Slightly reduced size to ensure it fits on left
                            fontWeight: FontWeight.bold,
                            letterSpacing: -1,
                          ),
                        ),
                        // Dynamic First Name
                        Text(
                          greetingName,
                          style: GoogleFonts.exo(
                            color: Colors.white,
                            fontSize: 22,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              
              // 2. Overlapping Search Bar with Notification Icon
              Positioned(
                bottom: -30, // Overlaps the bottom of the orange section
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  height: 65,
                  width: MediaQuery.of(context).size.width * 0.88,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(30),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.12),
                        blurRadius: 25,
                        offset: const Offset(0, 10),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      const SizedBox(width: 8),
                      const Icon(Icons.search_rounded, color: Color(0xFF800000), size: 26),
                      const SizedBox(width: 12),
                      const Expanded(
                        child: TextField(
                          decoration: InputDecoration(
                            hintText: 'Search destinations...',
                            hintStyle: TextStyle(color: Colors.grey, fontSize: 15),
                            border: InputBorder.none,
                          ),
                        ),
                      ),
                      // Beautiful Maroon Notification Button
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: const BoxDecoration(
                          gradient: LinearGradient(
                            colors: [Color(0xFF800000), Color(0xFFC62828)],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ), 
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(color: Color(0x40800000), blurRadius: 8, offset: Offset(0, 3)),
                          ],
                        ),
                        child: const Icon(Icons.notifications_none_rounded, color: Colors.white, size: 22),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 60),

          // --- FIRST SECTION: Service Icons (Always Visible, No Scroll) ---
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 5),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                _buildServiceIcon(
                  Icons.warning_amber_rounded, 
                  'Threats', 
                  () => Navigator.push(context, MaterialPageRoute(builder: (context) => const ThreatsPage()))
                ),
                _buildServiceIcon(
                  Icons.wb_sunny_rounded, 
                  'Weather', 
                  () => Navigator.push(context, MaterialPageRoute(builder: (context) => const ThreatsPage(autoOpenWeather: true)))
                ),
                _buildServiceIcon(Icons.add_circle_outline_rounded, 'ADD 1', null),
                _buildServiceIcon(Icons.add_circle_outline_rounded, 'ADD 2', null),
                _buildServiceIcon(
                  Icons.add_alert_rounded, 
                  'Report', 
                  () {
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
                      Navigator.push(
                        context, 
                        MaterialPageRoute(builder: (context) => const ThreatsPage(autoOpenReport: true)),
                      );
                    }
                  }
                ),
              ],
            ),
          ),

          const SizedBox(height: 35),

          // --- CATEGORY SECTION (MongoDB) ---
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Text(
              'FIND YOUR KIND OF TRIP',
              style: GoogleFonts.exo(fontSize: 10, fontWeight: FontWeight.bold, color: const Color(0xFF800000), letterSpacing: 1.2),
            ),
          ),
          const SizedBox(height: 5),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Text(
              'Explore by category',
              style: GoogleFonts.exo(fontSize: 24, fontWeight: FontWeight.bold, color: const Color(0xFF3E2723)),
            ),
          ),
          const SizedBox(height: 5),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Text(
              'Tap a category to see places to visit.',
              style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade600),
            ),
          ),
          const SizedBox(height: 20),
          
          _isLoadingCategories
              ? const Padding(
                  padding: EdgeInsets.all(40),
                  child: Center(child: CircularProgressIndicator()),
                )
              : Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  child: GridView.builder(
                    physics: const NeverScrollableScrollPhysics(), // Disable internal scroll
                    shrinkWrap: true, // Fit to content
                    itemCount: _categories.take(6).length, // Only take exactly 6 items
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 3, // 3 Columns
                      crossAxisSpacing: 10,
                      mainAxisSpacing: 15,
                      childAspectRatio: 0.85, // Adjust for vertical rectangle shape
                    ),
                    itemBuilder: (context, index) {
                      final cat = _categories[index];
                      // Convert hex string from python (e.g., "#FFE8C8") to Flutter Color
                      Color bgColor = Colors.white; // default
                      try {
                        String hexColor = cat['bgColor']?.toString() ?? '#FFFFFF';
                        hexColor = hexColor.replaceAll('#', '0xFF');
                        bgColor = Color(int.parse(hexColor));
                      } catch (e) {
                        debugPrint("Color parse error: $e");
                      }
                      
                      return _buildCategoryGridItem(
                        title: cat['name'] ?? 'Unknown',
                        subtitle: cat['subtitle'] ?? '',
                        imageUrl: cat['image'] ?? '',
                        bgColor: bgColor,
                      );
                    },
                  ),
                ),

          const SizedBox(height: 40),

          // --- SECOND SECTION: Trending Places (From MongoDB) ---
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Text(
              '$currentMonthName EDIT',
              style: GoogleFonts.exo(
                fontSize: 10,
                fontWeight: FontWeight.bold,
                color: const Color(0xFF800000),
                letterSpacing: 1.2,
              ),
            ),
          ),
          const SizedBox(height: 5),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Text(
              'This month’s picks',
              style: GoogleFonts.exo(
                fontSize: 24,
                fontWeight: FontWeight.bold,
                color: const Color(0xFF3E2723),
              ),
            ),
          ),
          const SizedBox(height: 5),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Text(
              'Featured places for your $currentMonthFormatted Sri Lanka itinerary.',
              style: GoogleFonts.exo(
                fontSize: 13,
                color: Colors.grey.shade600,
              ),
            ),
          ),

          const SizedBox(height: 20),

          // Render ONLY Monthly Picks from MongoDB Atlas in the right-scroll list!
          _isLoadingPicks
              ? const Padding(
                  padding: EdgeInsets.all(40),
                  child: Center(child: CircularProgressIndicator()),
                )
              : SizedBox(
                  height: 240,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.only(left: 25),
                    physics: const BouncingScrollPhysics(),
                    children: _monthlyPicks.map((pick) => _buildTopPickCard(
                      tag: pick['tag'],
                      title: pick['title'],
                      subtitle: pick['subtitle'],
                      imageUrl: pick['image'],
                    )).toList(),
                  ),
                ),

          const SizedBox(height: 20),

          // View More Button
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: GestureDetector(
              onTap: _showMorePlacesSheet, // Trigger the beautiful slide-up modal!
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(vertical: 16),
                decoration: BoxDecoration(
                  color: Colors.transparent,
                  border: Border.all(color: const Color(0xFF800000).withValues(alpha: 0.3), width: 1.5),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text('View more', style: GoogleFonts.exo(color: const Color(0xFF800000), fontWeight: FontWeight.bold, fontSize: 14)),
                    const SizedBox(width: 8),
                    const Icon(Icons.arrow_forward_ios, color: Color(0xFF800000), size: 14),
                  ],
                ),
              ),
            ),
          ),

          const SizedBox(height: 40),

          // --- THIRD SECTION: Live Interactive Threat Map ---
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Live Threat Map',
                  style: GoogleFonts.exo(
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                    color: const Color(0xFF5D4037),
                  ),
                ),
                GestureDetector(
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (context) => const ThreatsPage())),
                  child: Text('Tap pin for details', style: GoogleFonts.exo(fontSize: 12, color: const Color(0xFF800000), fontWeight: FontWeight.bold)),
                ),
              ],
            ),
          ),

          const SizedBox(height: 15),

          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: _buildHomeLiveMap(),
          ),
          
          const SizedBox(height: 35), // Removed 120 bottom padding since we now use native bottomNavigationBar
        ],
      ),
    );
      });
  }

  Widget _buildServiceIcon(IconData icon, String label, VoidCallback? onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF800000), Color(0xFFC62828)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              shape: BoxShape.circle,
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF800000).withValues(alpha: 0.3),
                  blurRadius: 10,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Icon(icon, color: Colors.white, size: 22),
          ),
          const SizedBox(height: 8),
          Text(
            label, 
            textAlign: TextAlign.center,
            style: GoogleFonts.exo(
              fontSize: 10, 
              fontWeight: FontWeight.bold, 
              color: const Color(0xFF5D4037)
            ),
          ),
        ],
      ),
    );
  }
}
