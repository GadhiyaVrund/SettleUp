import 'package:flutter/material.dart';

import '../core/theme.dart';
import 'activity_screen.dart';
import 'add_expense_screen.dart';
import 'groups_screen.dart';
import 'home_screen.dart';
import 'profile_screen.dart';

class AppShell extends StatefulWidget {
  const AppShell({super.key});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  int _index = 0;

  void _openAddExpense() {
    Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => const AddExpenseScreen()));
  }

  void _select(int index) {
    if (index == 2) {
      _openAddExpense();
      return;
    }
    setState(() => _index = index > 2 ? index - 1 : index);
  }

  @override
  Widget build(BuildContext context) {
    const pages = [
      HomeScreen(),
      GroupsScreen(),
      ActivityScreen(),
      ProfileScreen(),
    ];
    final width = MediaQuery.sizeOf(context).width;
    final wide = width >= 900;
    if (wide) {
      return Scaffold(
        body: Row(
          children: [
            Container(
              width: 250,
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(right: BorderSide(color: AppColors.border)),
              ),
              child: SafeArea(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(18, 22, 18, 18),
                  child: Column(
                    children: [
                      const Padding(
                        padding: EdgeInsets.symmetric(horizontal: 12),
                        child: Row(
                          children: [
                            _LogoMark(),
                            SizedBox(width: 11),
                            Expanded(
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                alignment: Alignment.centerLeft,
                                child: Text(
                                  'SettleUp',
                                  style: TextStyle(
                                    fontSize: 21,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.ink,
                                    letterSpacing: -.4,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 36),
                      _RailItem(
                        label: 'Home',
                        icon: Icons.home_rounded,
                        selected: _index == 0,
                        onTap: () => _select(0),
                      ),
                      _RailItem(
                        label: 'Groups',
                        icon: Icons.group_rounded,
                        selected: _index == 1,
                        onTap: () => _select(1),
                      ),
                      _RailItem(
                        label: 'Activity',
                        icon: Icons.notifications_rounded,
                        selected: _index == 2,
                        onTap: () => _select(3),
                      ),
                      _RailItem(
                        label: 'Profile',
                        icon: Icons.person_rounded,
                        selected: _index == 3,
                        onTap: () => _select(4),
                      ),
                      const Spacer(),
                      SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                          onPressed: _openAddExpense,
                          icon: const Icon(Icons.add_rounded),
                          label: const Text('Add expense'),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            Expanded(
              child: IndexedStack(index: _index, children: pages),
            ),
          ],
        ),
      );
    }

    return Scaffold(
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index < 2 ? _index : _index + 1,
        onDestinationSelected: _select,
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home_rounded),
            label: 'Home',
          ),
          NavigationDestination(
            icon: Icon(Icons.group_outlined),
            selectedIcon: Icon(Icons.group_rounded),
            label: 'Groups',
          ),
          NavigationDestination(icon: _AddNavIcon(), label: 'Add'),
          NavigationDestination(
            icon: Icon(Icons.notifications_outlined),
            selectedIcon: Icon(Icons.notifications_rounded),
            label: 'Activity',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline_rounded),
            selectedIcon: Icon(Icons.person_rounded),
            label: 'Profile',
          ),
        ],
      ),
    );
  }
}

class _LogoMark extends StatelessWidget {
  const _LogoMark();
  @override
  Widget build(BuildContext context) => Container(
    width: 38,
    height: 38,
    decoration: BoxDecoration(
      color: AppColors.primary,
      borderRadius: BorderRadius.circular(12),
    ),
    child: const Icon(Icons.compare_arrows_rounded, color: Colors.white),
  );
}

class _AddNavIcon extends StatelessWidget {
  const _AddNavIcon();
  @override
  Widget build(BuildContext context) => Container(
    width: 42,
    height: 42,
    decoration: const BoxDecoration(
      color: AppColors.primary,
      shape: BoxShape.circle,
    ),
    child: const Icon(Icons.add_rounded, color: Colors.white),
  );
}

class _RailItem extends StatelessWidget {
  const _RailItem({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 7),
    child: InkWell(
      borderRadius: BorderRadius.circular(13),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        decoration: BoxDecoration(
          color: selected ? AppColors.primarySoft : Colors.transparent,
          borderRadius: BorderRadius.circular(13),
        ),
        child: Row(
          children: [
            Icon(
              icon,
              color: selected ? AppColors.primary : AppColors.muted,
              size: 22,
            ),
            const SizedBox(width: 13),
            Text(
              label,
              style: TextStyle(
                color: selected ? AppColors.primary : AppColors.ink,
                fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
