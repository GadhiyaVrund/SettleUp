import 'package:flutter/material.dart';

import 'core/app_state.dart';
import 'core/theme.dart';
import 'screens/app_shell.dart';

class SettleUpApp extends StatefulWidget {
  const SettleUpApp({super.key});

  @override
  State<SettleUpApp> createState() => _SettleUpAppState();
}

class _SettleUpAppState extends State<SettleUpApp> {
  final AppState _state = AppState.seeded();

  @override
  void dispose() {
    _state.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AppStateScope(
      notifier: _state,
      child: MaterialApp(
        title: 'SettleUp',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light,
        home: const AppShell(),
      ),
    );
  }
}
