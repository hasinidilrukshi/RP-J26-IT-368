import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../auth/auth_page.dart'; // Import Auth Page

class ProfilePage extends StatefulWidget {
  const ProfilePage({super.key});

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  // We manage the login state here
  bool _isLoggedIn = false; // Start not logged in

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFFF3E0),
      appBar: AppBar(
        backgroundColor: const Color(0xFFFFF3E0),
        elevation: 0,
        title: Text('My Profile', style: GoogleFonts.exo(color: const Color(0xFF5D4037), fontWeight: FontWeight.bold)),
        actions: [
          if (_isLoggedIn)
            IconButton(
              icon: const Icon(Icons.logout, color: Colors.red),
              onPressed: () {
                setState(() {
                  _isLoggedIn = false;
                });
                ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Logged Out Successfully')));
              },
            )
        ],
      ),
      body: _isLoggedIn ? _buildUserProfile() : _buildGuestProfile(),
    );
  }

  Widget _buildGuestProfile() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.person_outline, size: 80, color: Colors.grey.shade400),
          const SizedBox(height: 20),
          Text('You are not logged in.', style: GoogleFonts.exo(fontSize: 18, color: Colors.grey.shade700)),
          const SizedBox(height: 20),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFE65100),
              padding: const EdgeInsets.symmetric(horizontal: 40, vertical: 15),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
            ),
            onPressed: () async {
              // Wait for the AuthPage to return a success signal
              final result = await Navigator.push(
                context, 
                MaterialPageRoute(builder: (_) => const AuthPage())
              );
              
              if (result == true) {
                setState(() {
                  _isLoggedIn = true;
                });
              }
            },
            child: Text('Login / Sign Up', style: GoogleFonts.exo(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 16)),
          )
        ],
      ),
    );
  }

  Widget _buildUserProfile() {
    return SingleChildScrollView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          // Profile Avatar with Edit Badge
          Stack(
            alignment: Alignment.bottomRight,
            children: [
              Container(
                height: 110,
                width: 110,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: const Color(0xFFE65100), width: 3),
                  image: const DecorationImage(
                    image: NetworkImage('https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=200'),
                    fit: BoxFit.cover,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.all(8),
                decoration: const BoxDecoration(color: Color(0xFF5D4037), shape: BoxShape.circle),
                child: const Icon(Icons.camera_alt, color: Colors.white, size: 16),
              )
            ],
          ),
          const SizedBox(height: 15),
          Text('Anuji Jithmini', style: GoogleFonts.exo(fontSize: 24, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
          Text('anujijithminixx@gmail.com', style: GoogleFonts.exo(fontSize: 14, color: Colors.grey.shade600)),
          
          const SizedBox(height: 35),
          
          // Route History Section
          Row(
            children: [
              const Icon(Icons.history, color: Color(0xFFE65100)),
              const SizedBox(width: 8),
              Text('My Route History', style: GoogleFonts.exo(fontSize: 18, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
            ],
          ),
          const SizedBox(height: 15),
          
          _buildHistoryCard('Kandy & Ella Explorer', 'Nov 16, 2026', '5 Stops • 7 Days', 'https://images.unsplash.com/photo-1552423814-c4980227babc?auto=format&fit=crop&q=80&w=300'),
          _buildHistoryCard('Historical Triangle', 'Oct 10, 2026', '3 Stops • 4 Days', 'https://images.unsplash.com/photo-1588598198422-963473a2d713?auto=format&fit=crop&q=80&w=300'),
          _buildHistoryCard('Southern Beaches', 'Sep 02, 2026', '4 Stops • 5 Days', 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=300'),
        ],
      ),
    );
  }

  Widget _buildHistoryCard(String title, String date, String details, String imageUrl) {
    return Container(
      margin: const EdgeInsets.only(bottom: 15),
      padding: const EdgeInsets.all(15),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(15),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, 4))],
      ),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(10),
            child: Image.network(imageUrl, width: 70, height: 70, fit: BoxFit.cover),
          ),
          const SizedBox(width: 15),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                const SizedBox(height: 4),
                Text(date, style: GoogleFonts.exo(fontSize: 12, color: const Color(0xFFE65100), fontWeight: FontWeight.bold)),
                const SizedBox(height: 4),
                Text(details, style: GoogleFonts.exo(fontSize: 11, color: Colors.grey.shade600)),
              ],
            ),
          ),
          const Icon(Icons.arrow_forward_ios, color: Colors.grey, size: 14)
        ],
      ),
    );
  }
}
