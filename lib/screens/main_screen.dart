import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'home/home_content.dart';
import 'route/route_content.dart';
import 'profile/profile_page.dart';
import '../services/user_session.dart';

class MainScreen extends StatefulWidget {
  const MainScreen({super.key});

  @override
  State<MainScreen> createState() => _MainScreenState();
}

class _MainScreenState extends State<MainScreen> {
  int _selectedIndex = 0;

  @override
  void initState() {
    super.initState();
    UserSession.loadSession(); // Load global session on app start
  }

  late final List<Widget> _pages = [
    HomeContent(onNavigateToRoute: () => setState(() => _selectedIndex = 1)),
    const RouteContent(), 
    const Center(child: Text('Safety Content', style: TextStyle(fontSize: 24, color: Color(0xFF5D4037)))),
    const Center(child: Text('Food Content', style: TextStyle(fontSize: 24, color: Color(0xFF5D4037)))),
    const ProfilePage(), 
  ];

  @override
  Widget build(BuildContext context) {
    // Listen to the global User Session to dynamically change the Nav Bar!
    return ValueListenableBuilder<Map<String, String>?>(
      valueListenable: UserSession.currentUser,
      builder: (context, user, child) {
        return Scaffold(
          backgroundColor: const Color(0xFFFFF3E0),
          resizeToAvoidBottomInset: true,
          body: IndexedStack(
            index: _selectedIndex,
            children: _pages,
          ),
          bottomNavigationBar: Container(
            height: 65,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: const BorderRadius.vertical(top: Radius.circular(25)),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF5D4037).withValues(alpha: 0.12),
                  blurRadius: 30,
                  offset: const Offset(0, -10),
                ),
              ],
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                _buildNavItem(0, Icons.home_outlined, Icons.home, "Home"),
                _buildNavItem(1, Icons.map_outlined, Icons.map, "Route"),
                _buildNavItem(2, Icons.shield_outlined, Icons.shield, "Safety"),
                _buildNavItem(3, Icons.restaurant_outlined, Icons.restaurant, "Food"),
                _buildProfileNavItem(user), // Custom dynamic avatar item
              ],
            ),
          ),
        );
      }
    );
  }

  Widget _buildProfileNavItem(Map<String, String>? user) {
    final isSelected = _selectedIndex == 4;
    return GestureDetector(
      onTap: () => setState(() => _selectedIndex = 4),
      behavior: HitTestBehavior.opaque,
      child: Container(
        color: Colors.transparent,
        width: 60,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          children: [
            user != null 
                ? Container(
                    decoration: isSelected ? BoxDecoration(shape: BoxShape.circle, border: Border.all(color: const Color(0xFF800000), width: 2)) : null,
                    child: CircleAvatar(radius: isSelected ? 12 : 11, backgroundImage: NetworkImage(user['avatar']!)),
                  )
                : Icon(
                    isSelected ? Icons.person : Icons.person_outline,
                    color: isSelected ? const Color(0xFF800000) : Colors.grey.shade400,
                    size: isSelected ? 26 : 24,
                  ),
            const SizedBox(height: 3),
            Text(
              user != null ? user['name']!.split(' ')[0] : 'Profile',
              style: GoogleFonts.exo(
                fontSize: 10,
                fontWeight: isSelected ? FontWeight.bold : FontWeight.w600,
                color: isSelected ? const Color(0xFF800000) : Colors.grey.shade500,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNavItem(int index, IconData outlineIcon, IconData filledIcon, String label) {
    bool isSelected = _selectedIndex == index;
    return GestureDetector(
      onTap: () => setState(() => _selectedIndex = index),
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AnimatedScale(
              duration: const Duration(milliseconds: 300),
              scale: isSelected ? 1.2 : 1.0,
              child: Icon(
                isSelected ? filledIcon : outlineIcon,
                color: isSelected 
                    ? const Color(0xFF800000) 
                    : Colors.grey.shade400,
                size: 28,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                color: isSelected 
                    ? const Color(0xFF800000) 
                    : Colors.grey.shade400,
                fontSize: 11,
                fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
