import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter_typeahead/flutter_typeahead.dart';
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'confirmation/confirmation_page.dart';

class RouteContent extends StatefulWidget {
  const RouteContent({super.key});

  @override
  State<RouteContent> createState() => _RouteContentState();
}

class _RouteContentState extends State<RouteContent> {
  double _budget = 2500;
  final List<String> _selectedClimates = []; // Start completely empty
  final List<String> _mustVisitPlaces = []; // Start completely empty
  final TextEditingController _placeController = TextEditingController();

  List<dynamic> _categories = [];
  bool _isLoadingCategories = true;
  Timer? _categoryTimer;

  String get baseUrl {
    if (kIsWeb) return 'http://127.0.0.1:8000';
    return Platform.isAndroid ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000';
  }

  @override
  void initState() {
    super.initState();
    _fetchCategories();
    // 2-second real-time sync with MongoDB Atlas Admin Console!
    _categoryTimer = Timer.periodic(const Duration(seconds: 2), (_) {
      if (mounted) {
        _fetchCategories();
      }
    });
  }

  @override
  void dispose() {
    _categoryTimer?.cancel();
    _placeController.dispose();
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
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoadingCategories = false;
        });
      }
    }
  }

  // Expanded Sri Lankan Cities & Villages list for Autocomplete
  final List<String> _sriLankanCities = [
    'Colombo', 'Kandy', 'Galle', 'Ella', 'Sigiriya', 'Nuwara Eliya', 
    'Trincomalee', 'Jaffna', 'Mirissa', 'Yala', 'Bentota', 'Anuradhapura', 
    'Polonnaruwa', 'Dambulla', 'Negombo', 'Matara', 'Hikkaduwa', 'Arugam Bay',
    'Udawalawe', 'Kitulgala', 'Unawatuna', 'Weligama', 'Tangalle', 'Dikwella',
    'Haputale', 'Badulla', 'Bandarawela', 'Ratnapura', 'Kurunegala', 'Puttalam',
    'Kalpitiya', 'Mannar', 'Vavuniya', 'Kilinochchi', 'Mullaitivu', 'Batticaloa',
    'Kataragama', 'Tissamaharama', 'Hambantota', 'Ambalangoda', 'Midigama',
    'Ahangama', 'Koggala', 'Habarana', 'Minneriya', 'Kaudulla', 'Pinnawala',
    'Dambadeniya', 'Yapahuwa', 'Mihintale', 'Avissawella', 'Hatton', 'Dickoya'
  ];

  DateTime? _startDate;
  DateTime? _endDate;
  int _peopleCount = 1;
  String _routePreference = 'recommended'; // Can be 'recommended', 'shortest', 'cheapest'

  int _calculateDays() {
    if (_startDate != null && _endDate != null) {
      // +1 to include both start and end days
      return _endDate!.difference(_startDate!).inDays + 1;
    }
    return 0;
  }

  void _selectDate(BuildContext context) async {
    final DateTimeRange? picked = await showDateRangePicker(
      context: context,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: const ColorScheme.light(
              primary: Color(0xFF800000), // header background color
              onPrimary: Colors.white, // header text color
              onSurface: Color(0xFF5D4037), // body text color
            ),
          ),
          child: child!,
        );
      },
    );

    if (picked != null) {
      setState(() {
        _startDate = picked.start;
        _endDate = picked.end;
      });
    }
  }

  bool get _isFormValid {
    return _selectedClimates.isNotEmpty && 
           _mustVisitPlaces.isNotEmpty && 
           _startDate != null && 
           _endDate != null;
  }

  void _addPlace() {
    final value = _placeController.text.trim();
    if (value.isNotEmpty) {
      setState(() {
        _mustVisitPlaces.add(value);
        _placeController.clear();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      physics: const BouncingScrollPhysics(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // --- HEADER ---
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(25, 60, 20, 40),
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
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Expanded(
                  flex: 6,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Ceylon Path',
                        style: GoogleFonts.exo(color: Colors.white.withValues(alpha: 0.9), fontSize: 13, fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        'Find Your\nPerfect Route',
                        style: GoogleFonts.exo(color: Colors.white, fontSize: 26, fontWeight: FontWeight.bold, height: 1.15),
                      ),
                      const SizedBox(height: 12),
                      Text(
                        'Tailor your dream\ndestination in Sri Lanka in\nseconds.',
                        style: GoogleFonts.exo(color: Colors.white.withValues(alpha: 0.85), fontSize: 12, height: 1.4),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  flex: 5,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(20),
                    child: Image.network(
                      'https://png.pngtree.com/png-vector/20230817/ourmid/pngtree-cartoon-road-and-hills-with-trees-in-the-background-clipart-vector-png-image_7023204.png',
                      height: 150,
                      fit: BoxFit.cover,
                      errorBuilder: (context, error, stackTrace) => Image.asset(
                        'assets/mask.png',
                        fit: BoxFit.contain,
                        errorBuilder: (context, error, stackTrace) => const Icon(Icons.map_rounded, size: 70, color: Colors.white),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 30),

          // --- 1. PREFERRED CLIMATES (MongoDB Atlas Live Sync) ---
          _buildSectionTitle('1. PREFERRED CLIMATES'),
          const SizedBox(height: 15),
          SizedBox(
            height: 110,
            child: _isLoadingCategories
                ? const Center(child: CircularProgressIndicator())
                : ListView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                    physics: const BouncingScrollPhysics(),
                    children: _categories.map((cat) => _buildClimateCard(
                      cat['name'] ?? 'Sunny',
                      cat['image'] ?? 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=300',
                    )).toList(),
                  ),
          ),

          const SizedBox(height: 30),

          // --- 2. MUST-VISIT PLACES ---
          _buildSectionTitle('2. MUST-VISIT PLACES'),
          const SizedBox(height: 15),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Container(
              height: 50,
              padding: const EdgeInsets.symmetric(horizontal: 15),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(15),
                border: Border.all(color: Colors.grey.shade200),
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.02), blurRadius: 10, offset: const Offset(0, 5)),
                ],
              ),
              child: Row(
                children: [
                  Icon(Icons.add, color: Colors.grey.shade400, size: 20),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TypeAheadField<String>(
                      controller: _placeController,
                      builder: (context, controller, focusNode) {
                        return TextField(
                          controller: controller,
                          focusNode: focusNode,
                          style: GoogleFonts.exo(color: const Color(0xFF5D4037), fontSize: 14),
                          decoration: InputDecoration(
                            hintText: 'Search Sri Lankan destinations...',
                            hintStyle: TextStyle(color: Colors.grey.shade400, fontSize: 13),
                            border: InputBorder.none,
                          ),
                          textInputAction: TextInputAction.done,
                          onSubmitted: (_) => _addPlace(),
                          onTapOutside: (event) {
                            FocusManager.instance.primaryFocus?.unfocus();
                          },
                        );
                      },
                      suggestionsCallback: (pattern) {
                        if (pattern.isEmpty) return <String>[];
                        return _sriLankanCities.where((city) => 
                          city.toLowerCase().contains(pattern.toLowerCase())
                        ).toList();
                      },
                      itemBuilder: (context, suggestion) {
                        return ListTile(
                          leading: const Icon(Icons.location_on_outlined, color: Color(0xFF800000)),
                          title: Text(suggestion, style: GoogleFonts.exo(color: const Color(0xFF5D4037))),
                        );
                      },
                      onSelected: (suggestion) {
                        setState(() {
                          _mustVisitPlaces.add(suggestion);
                          _placeController.clear();
                        });
                        FocusManager.instance.primaryFocus?.unfocus();
                      },
                    ),
                  ),
                  GestureDetector(
                    onTap: () {
                      _addPlace();
                      FocusManager.instance.primaryFocus?.unfocus(); // Close keyboard on add
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: const Color(0xFF800000).withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text('Add', style: GoogleFonts.exo(color: const Color(0xFF800000), fontWeight: FontWeight.bold, fontSize: 12)),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 15),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Wrap(
              spacing: 10,
              runSpacing: 10,
              children: _mustVisitPlaces.map((place) => _buildPlaceChip(place)).toList(),
            ),
          ),

          const SizedBox(height: 35),

          // --- 3. TRIP DURATION ---
          _buildSectionTitle('3. TRIP DURATION'),
          const SizedBox(height: 15),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: GestureDetector(
              onTap: () => _selectDate(context),
              child: Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  boxShadow: [
                    BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 15, offset: const Offset(0, 8)),
                  ],
                ),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.calendar_month_rounded, color: Color(0xFF800000), size: 22),
                            const SizedBox(width: 10),
                            Text(
                              _startDate != null && _endDate != null
                                  ? '${_startDate!.day}/${_startDate!.month}/${_startDate!.year} - ${_endDate!.day}/${_endDate!.month}/${_endDate!.year}'
                                  : 'Select Dates',
                              style: GoogleFonts.exo(
                                fontWeight: FontWeight.bold, 
                                fontSize: 15, 
                                color: const Color(0xFF5D4037)
                              ),
                            ),
                          ],
                        ),
                        if (_startDate != null && _endDate != null)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: const Color(0xFF800000).withValues(alpha: 0.1),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              '${_calculateDays()} Days',
                              style: GoogleFonts.exo(color: const Color(0xFF800000), fontWeight: FontWeight.bold, fontSize: 12),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),

          const SizedBox(height: 35),

          // --- NEW: NUMBER OF TRAVELERS ---
          _buildSectionTitle('4. NUMBER OF TRAVELERS'),
          const SizedBox(height: 15),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 15),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 15, offset: const Offset(0, 8)),
                ],
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.group_outlined, color: Color(0xFF800000), size: 22),
                      const SizedBox(width: 10),
                      Text('People', style: GoogleFonts.exo(fontWeight: FontWeight.bold, fontSize: 15, color: const Color(0xFF5D4037))),
                    ],
                  ),
                  Row(
                    children: [
                      GestureDetector(
                        onTap: () {
                          if (_peopleCount > 1) setState(() => _peopleCount--);
                        },
                        child: Container(
                          padding: const EdgeInsets.all(5),
                          decoration: BoxDecoration(
                            color: Colors.grey.shade100,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Icon(Icons.remove, size: 20, color: Color(0xFF5D4037)),
                        ),
                      ),
                      const SizedBox(width: 15),
                      Text('$_peopleCount', style: GoogleFonts.exo(fontWeight: FontWeight.bold, fontSize: 18, color: const Color(0xFF800000))),
                      const SizedBox(width: 15),
                      GestureDetector(
                        onTap: () => setState(() => _peopleCount++),
                        child: Container(
                          padding: const EdgeInsets.all(5),
                          decoration: BoxDecoration(
                            color: const Color(0xFF800000).withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Icon(Icons.add, size: 20, color: Color(0xFF800000)),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(height: 35),

          // --- 5. MAXIMUM BUDGET ---
          _buildSectionTitle('5. MAXIMUM BUDGET (Total)'),
          const SizedBox(height: 15),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                boxShadow: [
                  BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 15, offset: const Offset(0, 8)),
                ],
              ),
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text('USD \$${_budget.toInt()}', style: GoogleFonts.exo(fontWeight: FontWeight.bold, fontSize: 16, color: const Color(0xFF5D4037))),
                      Text('Adjustable', style: GoogleFonts.exo(fontWeight: FontWeight.w600, fontSize: 12, color: const Color(0xFF800000))),
                    ],
                  ),
                  const SizedBox(height: 10),
                  SliderTheme(
                    data: SliderThemeData(
                      activeTrackColor: const Color(0xFF800000),
                      inactiveTrackColor: Colors.grey.shade200,
                      thumbColor: Colors.white,
                      trackHeight: 4.0,
                    ),
                    child: Slider(
                      value: _budget,
                      min: 500,
                      max: 5000,
                      divisions: 90,
                      onChanged: (val) {
                        setState(() {
                          _budget = val;
                        });
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),

          const SizedBox(height: 35),
          
          // --- 6. ROUTE PREFERENCE ---
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: _buildRoutePreferenceSelector(),
          ),

          const SizedBox(height: 45),

          // --- NEXT BUTTON ---
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 25),
            child: GestureDetector(
              onTap: _isFormValid ? () {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) => ConfirmationPage(
                      selectedClimates: _selectedClimates,
                      selectedCities: _mustVisitPlaces,
                      startDate: _startDate,
                      endDate: _endDate,
                      budget: _budget,
                      peopleCount: _peopleCount,
                      routePreference: _routePreference,
                    ),
                  ),
                );
              } : null, // Disable tap if form is invalid
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 300),
                height: 55,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: _isFormValid ? const Color(0xFF800000) : Colors.grey.shade400, // Change color based on validation
                  borderRadius: BorderRadius.circular(20),
                  boxShadow: _isFormValid ? [
                    BoxShadow(color: const Color(0xFF800000).withValues(alpha: 0.3), blurRadius: 15, offset: const Offset(0, 8)),
                  ] : [],
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      _isFormValid ? 'Next Step' : 'Please complete all fields', 
                      style: GoogleFonts.exo(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 16)
                    ),
                    if (_isFormValid) ...[
                      const SizedBox(width: 8),
                      const Icon(Icons.arrow_forward, color: Colors.white, size: 20),
                    ]
                  ],
                ),
              ),
            ),
          ),

          const SizedBox(height: 35), // Removed 120 bottom padding since we now use native bottomNavigationBar
        ],
      ),
    );
  }

  Widget _buildRoutePreferenceSelector() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _buildSectionTitle('6. ROUTE PREFERENCE'),
        const SizedBox(height: 15),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            _buildPreferenceOption('shortest', 'https://cdn-icons-png.flaticon.com/512/1043/1043444.png', '⚡', 'Shortest', 'Fastest travel'),
            _buildPreferenceOption('recommended', 'https://cdn-icons-png.flaticon.com/512/1828/1828884.png', '🌟', 'Recommended', 'Best balance'),
            _buildPreferenceOption('cheapest', 'https://cdn-icons-png.flaticon.com/512/2489/2489756.png', '💰', 'Cheapest', 'Save money'),
          ],
        ),
      ],
    );
  }

  Widget _buildPreferenceOption(String value, String imageUrl, String fallbackEmoji, String title, String subtitle) {
    bool isSelected = _routePreference == value;
    
    return GestureDetector(
      onTap: () {
        setState(() {
          _routePreference = value;
        });
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
        width: MediaQuery.of(context).size.width * 0.28,
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 5),
        decoration: BoxDecoration(
          color: isSelected ? null : Colors.white,
          gradient: isSelected 
              ? const LinearGradient(
                  colors: [Color(0xFF800000), Color(0xFFC62828)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                )
              : null,
          borderRadius: BorderRadius.circular(18),
          boxShadow: isSelected 
              ? [BoxShadow(color: const Color(0xFF800000).withValues(alpha: 0.35), blurRadius: 12, offset: const Offset(0, 5))]
              : [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 6, offset: const Offset(0, 2))],
          border: Border.all(
            color: isSelected ? Colors.transparent : Colors.grey.shade200,
            width: 1.5,
          ),
        ),
        child: Column(
          children: [
            // 3D Cartoon Icon Container
            Container(
              height: 38,
              width: 38,
              padding: const EdgeInsets.all(5),
              decoration: BoxDecoration(
                color: isSelected ? Colors.white.withValues(alpha: 0.2) : const Color(0xFF800000).withValues(alpha: 0.08),
                shape: BoxShape.circle,
              ),
              child: Image.network(
                imageUrl,
                fit: BoxFit.contain,
                errorBuilder: (context, error, stackTrace) => Center(
                  child: Text(
                    fallbackEmoji,
                    style: const TextStyle(fontSize: 18),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              title, 
              style: GoogleFonts.exo(
                color: isSelected ? Colors.white : const Color(0xFF5D4037), 
                fontWeight: FontWeight.bold, 
                fontSize: 13
              )
            ),
            const SizedBox(height: 2),
            Text(
              subtitle, 
              style: GoogleFonts.exo(
                color: isSelected ? Colors.white70 : Colors.grey.shade500, 
                fontSize: 9
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionTitle(String title) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 25),
      child: Text(
        title,
        style: GoogleFonts.exo(fontSize: 11, fontWeight: FontWeight.w800, color: const Color(0xFF5D4037), letterSpacing: 0.5),
      ),
    );
  }

  Widget _buildClimateCard(String title, String imageUrl) {
    bool isSelected = _selectedClimates.contains(title);
    return GestureDetector(
      onTap: () {
        setState(() {
          if (isSelected) {
            _selectedClimates.remove(title);
          } else {
            _selectedClimates.add(title);
          }
        });
      },
      child: Container(
        width: 100,
        margin: const EdgeInsets.only(right: 15),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(15),
          border: Border.all(color: isSelected ? const Color(0xFF800000) : Colors.transparent, width: 2),
          boxShadow: [
            BoxShadow(color: Colors.black.withValues(alpha: 0.04), blurRadius: 10, offset: const Offset(0, 4)),
          ],
        ),
        child: Column(
          children: [
            Expanded(
              flex: 3,
              child: ClipRRect(
                borderRadius: BorderRadius.vertical(top: const Radius.circular(13), bottom: isSelected ? Radius.zero : const Radius.circular(13)),
                child: Image.network(
                  imageUrl, 
                  fit: BoxFit.cover, 
                  width: double.infinity,
                  errorBuilder: (context, error, stackTrace) => Container(
                    color: Colors.grey.shade200,
                    child: const Icon(Icons.broken_image, color: Colors.grey, size: 20),
                  ),
                ),
              ),
            ),
            Expanded(
              flex: 2,
              child: Center(
                child: Text(
                  title,
                  style: GoogleFonts.exo(
                    fontWeight: isSelected ? FontWeight.bold : FontWeight.w600,
                    fontSize: 12,
                    color: isSelected ? const Color(0xFF800000) : Colors.grey.shade600,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPlaceChip(String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: const Color(0xFF800000).withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(label, style: GoogleFonts.exo(color: const Color(0xFF800000), fontWeight: FontWeight.bold, fontSize: 11)),
          const SizedBox(width: 6),
          GestureDetector(
            onTap: () {
              setState(() {
                _mustVisitPlaces.remove(label);
              });
            },
            child: const Icon(Icons.cancel_outlined, color: Color(0xFF800000), size: 16),
          ),
        ],
      ),
    );
  }

  // Old mock calendar removed as it's replaced by real DateRangePicker
}
