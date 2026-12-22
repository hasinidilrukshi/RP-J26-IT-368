import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart'; // Add shared preferences
import '../auth/auth_page.dart'; // Import Auth Page
import '../route/plan/final_plan_page.dart'; // Import to navigate to the detailed route
import 'dart:convert'; // Import to use mock JSON data
import '../../services/user_session.dart';

class ProfilePage extends StatefulWidget {
  const ProfilePage({super.key});

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  // Removed old login state checking since UserSession handles it all now

  bool _showAvatarSelector = false;

  void _showChangePasswordSheet() {
    final TextEditingController oldPassController = TextEditingController();
    final TextEditingController newPassController = TextEditingController();
    final TextEditingController confirmPassController = TextEditingController();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return Padding(
          padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
          child: Container(
            padding: const EdgeInsets.all(25),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
            ),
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
                const SizedBox(height: 25),
                Text('Change Password', style: GoogleFonts.exo(fontSize: 22, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                const SizedBox(height: 10),
                Text('Ensure your new password is at least 6 characters long.', style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade600)),
                const SizedBox(height: 25),

                // Old Password
                _buildPasswordField('Old Password', oldPassController),
                const SizedBox(height: 15),
                
                // New Password
                _buildPasswordField('New Password', newPassController),
                const SizedBox(height: 15),

                // Confirm Password
                _buildPasswordField('Confirm New Password', confirmPassController),
                const SizedBox(height: 35),

                // Update Button
                GestureDetector(
                  onTap: () {
                    if (newPassController.text != confirmPassController.text) {
                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('New passwords do not match!'), backgroundColor: Colors.red));
                      return;
                    }
                    Navigator.pop(context);
                    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Password successfully updated!'), backgroundColor: Colors.green));
                  },
                  child: Container(
                    height: 55,
                    width: double.infinity,
                    decoration: BoxDecoration(
                      color: const Color(0xFF800000),
                      borderRadius: BorderRadius.circular(20),
                      boxShadow: [BoxShadow(color: const Color(0xFF800000).withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 5))],
                    ),
                    child: Center(
                      child: Text('Update Password', style: GoogleFonts.exo(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
                    ),
                  ),
                ),
                const SizedBox(height: 15),
              ],
            ),
          ),
        );
      },
    );
  }

  void _showRouteHistorySheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return Container(
          height: MediaQuery.of(context).size.height * 0.6,
          padding: const EdgeInsets.all(25),
          decoration: const BoxDecoration(
            color: Colors.white,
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
              const SizedBox(height: 25),
              Row(
                children: [
                  const Icon(Icons.history, color: Color(0xFF800000)),
                  const SizedBox(width: 10),
                  Text('Route History', style: GoogleFonts.exo(fontSize: 22, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                ],
              ),
              const SizedBox(height: 10),
              Text('Your past journeys.', style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade600)),
              const SizedBox(height: 20),
              Expanded(
                child: ListView(
                  physics: const BouncingScrollPhysics(),
                  children: [
                    _buildHistoryCard(
                      'Cultural Triangle Tour', 
                      'Completed on Oct 12, 2026', 
                      '7 Stops • 10 Days • \$450', 
                      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR7qHVA2Kte3ttuw--FQizLZGQ-JByuv68Wb3nYvlEQAZFzOAODZzCuzhSU&s', 
                      onTap: null, // No navigation allowed
                    ),
                    _buildHistoryCard(
                      'South Coast Surfing', 
                      'Completed on Sep 05, 2026', 
                      '4 Stops • 5 Days • \$120', 
                      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=300',
                      onTap: null, // No navigation allowed
                    ),
                    _buildHistoryCard(
                      'Wildlife Adventure', 
                      'Completed on Aug 20, 2026', 
                      '5 Stops • 7 Days • \$310', 
                      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRGo0jIvb3vzLeksjMSRvc_00uCjvTxbGnIhHbpRLHJ4BMEH6UAKDjfn8m9&s',
                      onTap: null, // No navigation allowed
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  void _showSavedRoutesSheet() {
    // Generate some beautiful mock data so the screen isn't empty when they tap it!
    final mockRouteData = {
      "routes": {
        "recommended_route": {
          "summary": {
            "total_cost_usd": 283.77,
            "total_hours": 18.5,
            "preference_score": 95.0
          },
          "stops": [
            {
              "day": 1,
              "stop_number": 1,
              "place_name": "Royal Botanical Gardens Kandy",
              "climate": "Moderate",
              "vibe": "Nature",
              "cost_usd": 10.0,
              "latitude": 7.2714,
              "longitude": 80.5950
            },
            {
              "day": 1,
              "stop_number": 2,
              "place_name": "Temple of the Sacred Tooth",
              "climate": "Moderate",
              "vibe": "Culture",
              "cost_usd": 10.0,
              "latitude": 7.2936,
              "longitude": 80.6415
            },
            {
              "day": 2,
              "stop_number": 1,
              "place_name": "Ella Rock",
              "climate": "Cool",
              "vibe": "Adventure",
              "cost_usd": 0.0,
              "latitude": 6.8582,
              "longitude": 81.0543
            }
          ]
        }
      },
      "ai_suggestions": [
        {
          "name": "Nuwara Eliya",
          "description": "Since you love cool climates, visit Little England! Colonial architecture, strawberry farms, and Gregory Lake boating.",
          "image": "cool"
        }
      ],
      "ai_tips": [
        {
          "title": "Train Kandy → Ella",
          "description": "Scenic route • budget-friendly",
          "cost": "\$0.80"
        }
      ]
    };

    // Define initial states OUTSIDE the builder so they aren't reset on every StateSetter call
    bool isRoute1Visible = true;
    bool isRoute2Visible = true;
    bool isRoute1Favorite = true;
    bool isRoute2Favorite = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) {
        return StatefulBuilder(
          builder: (BuildContext context, StateSetter setModalState) {
            return Container(
              height: MediaQuery.of(context).size.height * 0.6,
              padding: const EdgeInsets.all(25),
              decoration: const BoxDecoration(
                color: Colors.white,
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
                  const SizedBox(height: 25),
                  Row(
                    children: [
                      const Icon(Icons.bookmark, color: Color(0xFF800000)),
                      const SizedBox(width: 10),
                      Text('Saved & Favorites', style: GoogleFonts.exo(fontSize: 22, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                    ],
                  ),
                  const SizedBox(height: 20),
                  Expanded(
                    child: ListView(
                      physics: const BouncingScrollPhysics(),
                      children: [
                        if (isRoute1Visible)
                          _buildHistoryCard(
                            'Ultimate Hill Country', 
                            'Saved just now', 
                            '3 Stops • \$283.77', 
                            'https://tropicalessenceglobal.com/wp-content/uploads/2025/11/Inbound-scaled.jpg', 
                            isFavorite: isRoute1Favorite,
                            onTap: () {
                              Navigator.pop(context);
                              Navigator.push(context, MaterialPageRoute(builder: (context) => FinalPlanPage(routeData: mockRouteData)));
                            },
                            onFavoriteToggle: () {
                              setModalState(() {
                                isRoute1Favorite = !isRoute1Favorite;
                              });
                            },
                            onDelete: () {
                              setModalState(() {
                                isRoute1Visible = false;
                              });
                            }
                          ),
                        if (isRoute2Visible)
                          _buildHistoryCard(
                            'Southern Coastal Escape', 
                            'Saved 2 days ago', 
                            '6 Stops • \$150.00', 
                            'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=300',
                            isFavorite: isRoute2Favorite,
                            onTap: () {
                              Navigator.pop(context);
                              Navigator.push(context, MaterialPageRoute(builder: (context) => FinalPlanPage(routeData: mockRouteData)));
                            },
                            onFavoriteToggle: () {
                              setModalState(() {
                                isRoute2Favorite = !isRoute2Favorite;
                              });
                            },
                            onDelete: () {
                              setModalState(() {
                                isRoute2Visible = false;
                              });
                            }
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            );
          }
        );
      },
    );
  }

  Widget _buildHistoryCard(String title, String date, String details, String imageUrl, {bool isFavorite = false, VoidCallback? onTap, VoidCallback? onFavoriteToggle, VoidCallback? onDelete}) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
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
              child: Image.network(
                imageUrl, 
                width: 70, 
                height: 70, 
                fit: BoxFit.cover,
                errorBuilder: (context, error, stackTrace) => Container(
                  width: 70,
                  height: 70,
                  color: Colors.grey.shade200,
                  child: const Icon(Icons.broken_image, color: Colors.grey),
                ),
              ),
            ),
            const SizedBox(width: 15),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(child: Text(title, style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037)), maxLines: 1, overflow: TextOverflow.ellipsis)),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(date, style: GoogleFonts.exo(fontSize: 12, color: const Color(0xFF800000), fontWeight: FontWeight.bold)),
                  const SizedBox(height: 4),
                  Text(details, style: GoogleFonts.exo(fontSize: 11, color: Colors.grey.shade600)),
                ],
              ),
            ),
            const SizedBox(width: 10),
            
            // Action Buttons
            Column(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                if (onFavoriteToggle != null)
                  GestureDetector(
                    onTap: onFavoriteToggle,
                    child: Icon(
                      isFavorite ? Icons.favorite : Icons.favorite_border, 
                      color: isFavorite ? Colors.red : Colors.grey.shade400, 
                      size: 20
                    ),
                  ),
                const SizedBox(height: 15),
                if (onDelete != null)
                  GestureDetector(
                    onTap: onDelete,
                    child: const Icon(Icons.delete_outline, color: Colors.red, size: 20),
                  ),
              ],
            )
          ],
        ),
      ),
    );
  }

  void _showEditProfileSheet(Map<String, String> user) {
    final TextEditingController nameController = TextEditingController(text: user['name']);
    String localSelectedAvatar = user['avatar']!; // Local state for the bottom sheet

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
                    const SizedBox(height: 25),
                    Text('Edit Profile', style: GoogleFonts.exo(fontSize: 22, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                    const SizedBox(height: 10),
                    Text('Update your display name and avatar below.', style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade600)),
                    const SizedBox(height: 25),

                    // Avatar Selection Row inside Modal
                    Center(
                      child: Text('Choose an Avatar', style: GoogleFonts.exo(fontSize: 13, fontWeight: FontWeight.bold, color: Colors.grey.shade500)),
                    ),
                    const SizedBox(height: 15),
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          _buildModalAvatarChoice('https://api.dicebear.com/7.x/adventurer/png?seed=Felix', localSelectedAvatar, (newAvatar) => setModalState(() => localSelectedAvatar = newAvatar)),
                          _buildModalAvatarChoice('https://api.dicebear.com/7.x/adventurer/png?seed=Aneka', localSelectedAvatar, (newAvatar) => setModalState(() => localSelectedAvatar = newAvatar)),
                          _buildModalAvatarChoice('https://api.dicebear.com/7.x/adventurer/png?seed=Jack', localSelectedAvatar, (newAvatar) => setModalState(() => localSelectedAvatar = newAvatar)),
                          _buildModalAvatarChoice('https://api.dicebear.com/7.x/adventurer/png?seed=Jocelyn', localSelectedAvatar, (newAvatar) => setModalState(() => localSelectedAvatar = newAvatar)),
                          _buildModalAvatarChoice('https://api.dicebear.com/7.x/adventurer/png?seed=Oliver', localSelectedAvatar, (newAvatar) => setModalState(() => localSelectedAvatar = newAvatar)),
                        ],
                      ),
                    ),
                    const SizedBox(height: 30),

                    // Name Input
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 20),
                      decoration: BoxDecoration(
                        color: Colors.grey.shade50, 
                        borderRadius: BorderRadius.circular(15), 
                        border: Border.all(color: Colors.grey.shade300)
                      ),
                      child: TextField(
                        controller: nameController,
                        style: GoogleFonts.exo(fontSize: 14),
                        decoration: InputDecoration(
                          border: InputBorder.none, 
                          hintText: 'Full Name', 
                          hintStyle: TextStyle(color: Colors.grey.shade400),
                          icon: Icon(Icons.person_outline, color: Colors.grey.shade400, size: 20)
                        ),
                      ),
                    ),
                    const SizedBox(height: 35),

                    // Save Button
                    GestureDetector(
                      onTap: () {
                        if (nameController.text.trim().isEmpty) {
                          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Name cannot be empty!'), backgroundColor: Colors.red));
                          return;
                        }
                        
                        // Save both the name and the new avatar to global state
                        UserSession.updateName(nameController.text.trim());
                        if (localSelectedAvatar != user['avatar']) {
                          UserSession.updateAvatar(localSelectedAvatar);
                        }
                        
                        Navigator.pop(context);
                        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Profile updated successfully!'), backgroundColor: Colors.green));
                      },
                      child: Container(
                        height: 55,
                        width: double.infinity,
                        decoration: BoxDecoration(
                          color: const Color(0xFF800000),
                          borderRadius: BorderRadius.circular(20),
                          boxShadow: [BoxShadow(color: const Color(0xFF800000).withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 5))],
                        ),
                        child: Center(
                          child: Text('Save Changes', style: GoogleFonts.exo(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)),
                        ),
                      ),
                    ),
                    const SizedBox(height: 15),
                  ],
                ),
              ),
            );
          }
        );
      },
    );
  }

  Widget _buildModalAvatarChoice(String url, String currentSelected, Function(String) onSelect) {
    bool isSelected = url == currentSelected;
    return GestureDetector(
      onTap: () => onSelect(url),
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 5),
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(
            color: isSelected ? const Color(0xFF800000) : Colors.transparent, 
            width: 3
          ),
        ),
        child: CircleAvatar(
          radius: 25,
          backgroundImage: NetworkImage(url),
          backgroundColor: Colors.grey.shade200,
        ),
      ),
    );
  }

  Widget _buildPasswordField(String hint, TextEditingController controller) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      decoration: BoxDecoration(
        color: Colors.grey.shade50, 
        borderRadius: BorderRadius.circular(15), 
        border: Border.all(color: Colors.grey.shade300)
      ),
      child: TextField(
        controller: controller,
        obscureText: true,
        style: GoogleFonts.exo(fontSize: 14),
        decoration: InputDecoration(
          border: InputBorder.none, 
          hintText: hint, 
          hintStyle: TextStyle(color: Colors.grey.shade400),
          icon: Icon(Icons.lock_outline, color: Colors.grey.shade400, size: 20)
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<Map<String, String>?>(
      valueListenable: UserSession.currentUser,
      builder: (context, user, child) {
        if (user == null) {
          // If not logged in, just show the Auth Page natively instead of the guest screen
          return const AuthPage();
        }
        
        return Scaffold(
          backgroundColor: const Color(0xFFFFF3E0),
          appBar: AppBar(
            backgroundColor: const Color(0xFFFFF3E0),
            elevation: 0,
            title: Text('My Profile', style: GoogleFonts.exo(color: const Color(0xFF5D4037), fontWeight: FontWeight.bold)),
            actions: [
              IconButton(
                icon: const Icon(Icons.logout, color: Colors.red),
                onPressed: () {
                  UserSession.logout();
                  ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Logged Out Successfully')));
                },
              )
            ],
          ),
          body: _buildUserProfile(user),
        );
      }
    );
  }

  Widget _buildUserProfile(Map<String, String> user) {
    return SingleChildScrollView(
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          // Profile Avatar WITHOUT Edit Badge
          Container(
            height: 120,
            width: 120,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: const Color(0xFF800000), width: 3),
              boxShadow: [BoxShadow(color: const Color(0xFF800000).withValues(alpha: 0.2), blurRadius: 15, offset: const Offset(0, 5))],
              image: DecorationImage(
                image: NetworkImage(user['avatar']!),
                fit: BoxFit.cover,
              ),
            ),
          ),
          const SizedBox(height: 15),
          Text(user['name']!, style: GoogleFonts.exo(fontSize: 26, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
          Text(user['email']!, style: GoogleFonts.exo(fontSize: 14, color: Colors.grey.shade600)),
          
          const SizedBox(height: 35),
          
          // Settings and Features List
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
              boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 10, offset: const Offset(0, 4))],
            ),
            child: Material( // Wrap with Material to fix ListTile InkSplash error
              color: Colors.transparent,
              child: Column(
                children: [
                  _buildSettingsTile(Icons.edit_outlined, 'Edit Profile', onTap: () => _showEditProfileSheet(user)),
                  const Divider(height: 1, color: Color(0xFFEEEEEE)),
                  _buildSettingsTile(Icons.history, 'Route History', onTap: _showRouteHistorySheet),
                  const Divider(height: 1, color: Color(0xFFEEEEEE)),
                  _buildSettingsTile(Icons.favorite_border, 'Saved & Favorite Routes', onTap: _showSavedRoutesSheet),
                  const Divider(height: 1, color: Color(0xFFEEEEEE)),
                  _buildSettingsTile(Icons.lock_outline, 'Change Password', onTap: _showChangePasswordSheet),
                  const Divider(height: 1, color: Color(0xFFEEEEEE)),
                  SwitchListTile(
                    title: Text('Push Notifications', style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
                    value: true,
                    activeColor: const Color(0xFF800000),
                    onChanged: (bool value) {
                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Notification settings updated.')));
                    },
                    secondary: const Icon(Icons.notifications_active_outlined, color: Color(0xFF800000)),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAvatarChoice(String url, String currentAvatar) {
    bool isSelected = url == currentAvatar;
    return GestureDetector(
      onTap: () => UserSession.updateAvatar(url),
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 5),
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(
            color: isSelected ? const Color(0xFF800000) : Colors.transparent, 
            width: 3
          ),
        ),
        child: CircleAvatar(
          radius: 25,
          backgroundImage: NetworkImage(url),
          backgroundColor: Colors.grey.shade200,
        ),
      ),
    );
  }

  Widget _buildSettingsTile(IconData icon, String title, {required VoidCallback onTap}) {
    return ListTile(
      leading: Icon(icon, color: const Color(0xFF800000)),
      title: Text(title, style: GoogleFonts.exo(fontSize: 16, fontWeight: FontWeight.bold, color: const Color(0xFF5D4037))),
      trailing: const Icon(Icons.arrow_forward_ios, color: Colors.grey, size: 16),
      onTap: onTap,
    );
  }
}
