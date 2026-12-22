import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

class UserSession {
  // Global reactive state for the user session
  static final ValueNotifier<Map<String, String>?> currentUser = ValueNotifier(null);

  // Initialize session on app startup
  static Future<void> loadSession() async {
    final prefs = await SharedPreferences.getInstance();
    final isLoggedIn = prefs.getBool('is_logged_in') ?? false;
    
    if (isLoggedIn) {
      currentUser.value = {
        'name': prefs.getString('user_name') ?? 'Kamal Jayaweera',
        'email': prefs.getString('user_email') ?? 'kamala@gmail.com',
        'avatar': prefs.getString('user_avatar') ?? 'https://api.dicebear.com/7.x/adventurer/png?seed=Felix',
      };
    }
  }

  // Handle Login / Registration success
  static Future<void> login(String name, String email) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('is_logged_in', true);
    await prefs.setString('user_name', name);
    await prefs.setString('user_email', email);
    
    // Default avatar if they don't have one
    if (!prefs.containsKey('user_avatar')) {
      await prefs.setString('user_avatar', 'https://api.dicebear.com/7.x/adventurer/png?seed=Felix');
    }
    
    currentUser.value = {
      'name': name,
      'email': email,
      'avatar': prefs.getString('user_avatar')!,
    };
  }

  // Update chosen cartoon avatar
  static Future<void> updateAvatar(String avatarUrl) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('user_avatar', avatarUrl);
    
    if (currentUser.value != null) {
      currentUser.value = {
        ...currentUser.value!,
        'avatar': avatarUrl,
      };
    }
  }

  // Update display name
  static Future<void> updateName(String newName) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('user_name', newName);
    
    if (currentUser.value != null) {
      currentUser.value = {
        ...currentUser.value!,
        'name': newName,
      };
    }
  }

  // Handle Logout
  static Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.clear();
    currentUser.value = null;
  }
}
