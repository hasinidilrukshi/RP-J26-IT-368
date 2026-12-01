import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../route/loading/generating_route_page.dart';

class AuthPage extends StatefulWidget {
  final Map<String, dynamic>? requestData; // Passed from confirmation page

  const AuthPage({super.key, this.requestData});

  @override
  State<AuthPage> createState() => _AuthPageState();
}

class _AuthPageState extends State<AuthPage> with SingleTickerProviderStateMixin {
  bool _isLogin = true;
  late AnimationController _logoAnimationController;
  late Animation<double> _logoScaleAnimation;

  @override
  void initState() {
    super.initState();
    _logoAnimationController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 2),
    )..repeat(reverse: true);
    
    _logoScaleAnimation = Tween<double>(begin: 0.95, end: 1.05).animate(
      CurvedAnimation(parent: _logoAnimationController, curve: Curves.easeInOut),
    );
  }

  @override
  void dispose() {
    _logoAnimationController.dispose();
    super.dispose();
  }

  void _submit() {
    // Mock Authentication Success
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(_isLogin ? 'Login Successful!' : 'Account Created!'),
        backgroundColor: Colors.green,
      )
    );

    // If they came from the route planner, send them to the loading screen
    if (widget.requestData != null) {
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
          builder: (context) => GeneratingRoutePage(requestData: widget.requestData!),
        ),
      );
    } else {
      // If they came from the Profile page, return true to tell ProfilePage they logged in
      Navigator.pop(context, true); 
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFFF3E0),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: Color(0xFF5D4037)),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 30, vertical: 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            // Animated Logo
            ScaleTransition(
              scale: _logoScaleAnimation,
              child: Container(
                height: 120,
                width: 120,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFFE65100).withValues(alpha: 0.3),
                      blurRadius: 20,
                      offset: const Offset(0, 10),
                    )
                  ],
                ),
                child: ClipOval(
                  child: Image.network(
                    'https://dcassetcdn.com/design_img/3643574/770693/770693_20565344_3643574_0f8b19c0_image.jpg',
                    fit: BoxFit.cover,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 30),
            
            Text(
              _isLogin ? 'Welcome Back!' : 'Join TravelBuddy', 
              style: GoogleFonts.exo(fontSize: 32, fontWeight: FontWeight.bold, color: const Color(0xFFE65100))
            ),
            const SizedBox(height: 10),
            Text(
              _isLogin ? 'Sign in to save your personalized routes.' : 'Create an account to track your journeys.', 
              style: GoogleFonts.exo(fontSize: 14, color: Colors.grey.shade600), 
              textAlign: TextAlign.center
            ),
            
            const SizedBox(height: 40),

            if (!_isLogin) ...[
              _buildTextField(Icons.person_outline, 'Full Name'),
              const SizedBox(height: 20),
            ],
            
            _buildTextField(Icons.email_outlined, 'Email Address'),
            const SizedBox(height: 20),
            _buildTextField(Icons.lock_outline, 'Password', isPassword: true),

            const SizedBox(height: 40),

            // Submit Button
            GestureDetector(
              onTap: _submit,
              child: Container(
                height: 55,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: const Color(0xFFE65100),
                  borderRadius: BorderRadius.circular(25),
                  boxShadow: [BoxShadow(color: const Color(0xFFE65100).withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 5))],
                ),
                child: Center(
                  child: Text(
                    _isLogin ? 'Login & Continue' : 'Sign Up & Continue', 
                    style: GoogleFonts.exo(color: Colors.white, fontSize: 16, fontWeight: FontWeight.bold)
                  ),
                ),
              ),
            ),

            const SizedBox(height: 20),

            // Toggle Login/Signup
            GestureDetector(
              onTap: () {
                setState(() {
                  _isLogin = !_isLogin;
                });
              },
              child: Text(
                _isLogin ? 'Don\'t have an account? Sign Up' : 'Already have an account? Login',
                style: GoogleFonts.exo(
                  fontSize: 14, 
                  fontWeight: FontWeight.w600, 
                  color: const Color(0xFF5D4037),
                  decoration: TextDecoration.underline,
                ),
              ),
            )
          ],
        ),
      ),
    );
  }

  Widget _buildTextField(IconData icon, String hint, {bool isPassword = false}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      decoration: BoxDecoration(
        color: Colors.white, 
        borderRadius: BorderRadius.circular(15), 
        border: Border.all(color: Colors.grey.shade300)
      ),
      child: TextField(
        obscureText: isPassword,
        decoration: InputDecoration(
          border: InputBorder.none, 
          hintText: hint, 
          icon: Icon(icon, color: Colors.grey)
        ),
      ),
    );
  }
}
