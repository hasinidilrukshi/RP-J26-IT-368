import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_custom_clippers/flutter_custom_clippers.dart'; // Wavy header
import '../route/loading/generating_route_page.dart';
import '../main_screen.dart'; // Add this import for navigation
import '../../services/user_session.dart';

class AuthPage extends StatefulWidget {
  final Map<String, dynamic>? requestData; // Passed from confirmation page

  const AuthPage({super.key, this.requestData});

  @override
  State<AuthPage> createState() => _AuthPageState();
}

class _AuthPageState extends State<AuthPage> {
  bool _isLogin = true;
  bool _isLoading = false;

  final TextEditingController _nameController = TextEditingController();
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();

  // Try 10.0.2.2 for emulators, but fallback to 127.0.0.1 if that fails on this specific system
  String get baseUrl => Platform.isAndroid ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000';

  @override
  void initState() {
    super.initState();
  }

  @override
  void dispose() {
    super.dispose();
  }

  void _submit() async {
    if (_emailController.text.isEmpty || _passwordController.text.isEmpty || (!_isLogin && _nameController.text.isEmpty)) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Please fill all fields!'), backgroundColor: Colors.red));
      return;
    }

    setState(() => _isLoading = true);

    try {
      final endpoint = _isLogin ? '/api/auth/login' : '/api/auth/register';
      final payload = _isLogin
          ? {'email': _emailController.text, 'password': _passwordController.text}
          : {'name': _nameController.text, 'email': _emailController.text, 'password': _passwordController.text};

      final response = await http.post(
        Uri.parse('$baseUrl$endpoint'),
        headers: {'Content-Type': 'application/json'},
        body: json.encode(payload),
      );

      final data = json.decode(response.body);

      if (response.statusCode == 200) {
          if (_isLogin) {
          // Save session using SharedPreferences
          final prefs = await SharedPreferences.getInstance();
          await prefs.setBool('is_logged_in', true);
          await prefs.setString('user_name', data['user']['name']);
          await prefs.setString('user_email', data['user']['email']);

          // Update global state!
          await UserSession.login(data['user']['name'], data['user']['email']);

          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Welcome back, ${data['user']['name']}!'), backgroundColor: Colors.green));

          if (widget.requestData != null) {
            Navigator.pushReplacement(
              context,
              MaterialPageRoute(builder: (context) => GeneratingRoutePage(requestData: widget.requestData!)),
            );
          } else {
            // Push replacement to MainScreen so we don't accidentally pop the only screen!
            Navigator.pushAndRemoveUntil(
              context, 
              MaterialPageRoute(builder: (context) => const MainScreen()),
              (route) => false, // Remove all previous routes
            );
          }
        } else {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Account Created! Please Login.'), backgroundColor: Colors.green));
          setState(() { _isLogin = true; }); // Switch to login tab automatically
        }
      } else {
        throw Exception(data['detail'] ?? 'Authentication failed');
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceAll('Exception: ', '')), backgroundColor: Colors.red));
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white, // Changed background to white
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // --- TOP WAVY HEADER ---
            ClipPath(
              clipper: WaveClipperTwo(),
              child: Container(
                height: MediaQuery.of(context).size.height * 0.35,
                width: double.infinity,
                decoration: const BoxDecoration(
                  image: DecorationImage(
                    image: NetworkImage('https://images.unsplash.com/photo-1596422846543-74c6ca7f4a21?auto=format&fit=crop&q=80&w=600'),
                    fit: BoxFit.cover,
                  ),
                ),
                child: Container(
                  decoration: const BoxDecoration(
                    gradient: LinearGradient(
                      colors: [Color(0xFF800000), Color(0xFFC62828), Color(0xFFE53935)], // Lighter, vibrant Ruby-Maroon Gradient
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                  ),
                  child: Stack(
                    children: [
                      Positioned(
                        top: 40,
                        left: 10,
                        child: IconButton(
                          icon: const Icon(Icons.arrow_back, color: Colors.white),
                          onPressed: () => Navigator.pop(context),
                        ),
                      ),
                      Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            // Large Clean Logo Image with Theme Circular Container & Gold Border
                            Container(
                              padding: const EdgeInsets.all(18),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: Colors.white.withValues(alpha: 0.15),
                                border: Border.all(color: Colors.amber.shade300, width: 3),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(alpha: 0.25),
                                    blurRadius: 15,
                                    offset: const Offset(0, 5),
                                  ),
                                ],
                              ),
                              child: Image.asset(
                                'assets/LOGO.png',
                                height: 120,
                                width: 120,
                                fit: BoxFit.contain,
                                errorBuilder: (context, error, stackTrace) => const Icon(Icons.travel_explore, size: 80, color: Colors.white),
                              ),
                            ),
                          ],
                        ),
                      )
                    ],
                  ),
                ),
              ),
            ),
            
            // --- FORM CONTENT ---
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 30, vertical: 20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _isLogin ? 'Sign in' : 'Create Account', 
                    style: GoogleFonts.exo(fontSize: 32, fontWeight: FontWeight.w900, color: const Color(0xFF5D4037))
                  ),
                  const SizedBox(height: 10),
                  Text(
                    _isLogin ? 'Sign in to save your personalized routes.' : 'Create an account to track your journeys.', 
                    style: GoogleFonts.exo(fontSize: 14, color: Colors.grey.shade600), 
                  ),
                  
                  const SizedBox(height: 30),

                  if (!_isLogin) ...[
                    Text('Full Name', style: GoogleFonts.exo(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.grey.shade700)),
                    const SizedBox(height: 5),
                    _buildTextField(Icons.person_outline, 'Kamal Jayaweera', controller: _nameController),
                    const SizedBox(height: 20),
                  ],
                  
                  Text('Email', style: GoogleFonts.exo(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.grey.shade700)),
                  const SizedBox(height: 5),
                  _buildTextField(Icons.email_outlined, 'kamal@email.com', controller: _emailController),
                  const SizedBox(height: 20),
                  
                  Text('Password', style: GoogleFonts.exo(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.grey.shade700)),
                  const SizedBox(height: 5),
                  _buildTextField(Icons.lock_outline, '••••••••', isPassword: true, controller: _passwordController),

                  if (_isLogin) ...[
                    const SizedBox(height: 10),
                    Align(
                      alignment: Alignment.centerRight,
                      child: Text('Forgot Password?', style: GoogleFonts.exo(fontSize: 12, fontWeight: FontWeight.bold, color: const Color(0xFF800000))),
                    ),
                  ],

                  const SizedBox(height: 30),

                  // Submit Button
                  GestureDetector(
                    onTap: _isLoading ? null : _submit,
                    child: Container(
                      height: 55,
                      width: double.infinity,
                      decoration: BoxDecoration(
                        color: const Color(0xFF800000), // Rich Maroon Theme
                        borderRadius: BorderRadius.circular(15),
                        boxShadow: [BoxShadow(color: const Color(0xFF800000).withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 5))],
                      ),
                      child: Center(
                        child: _isLoading 
                            ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                            : Text(
                                _isLogin ? 'Sign in' : 'Sign Up', 
                                style: GoogleFonts.exo(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)
                              ),
                      ),
                    ),
                  ),

                  const SizedBox(height: 20),

                  // Toggle Login/Signup
                  Center(
                    child: GestureDetector(
                      onTap: () {
                        setState(() {
                          _isLogin = !_isLogin;
                        });
                      },
                      child: RichText(
                        text: TextSpan(
                          text: _isLogin ? "Don't have an Account? " : "Already have an Account? ",
                          style: GoogleFonts.exo(fontSize: 13, color: Colors.grey.shade700),
                          children: [
                            TextSpan(
                              text: _isLogin ? 'Sign up' : 'Sign in',
                              style: GoogleFonts.exo(fontSize: 13, color: const Color(0xFF800000), fontWeight: FontWeight.bold),
                            )
                          ]
                        ),
                      ),
                    ),
                  )
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTextField(IconData icon, String hint, {bool isPassword = false, required TextEditingController controller}) {
    return Container(
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: Color(0xFF800000), width: 1.5))
      ),
      child: TextField(
        controller: controller,
        obscureText: isPassword,
        style: GoogleFonts.exo(fontSize: 15, color: const Color(0xFF5D4037)),
        decoration: InputDecoration(
          border: InputBorder.none, 
          hintText: hint, 
          hintStyle: TextStyle(color: Colors.grey.shade400, fontSize: 14),
          prefixIcon: Icon(icon, color: Colors.grey.shade400, size: 20),
          prefixIconConstraints: const BoxConstraints(minWidth: 35),
        ),
      ),
    );
  }
}
