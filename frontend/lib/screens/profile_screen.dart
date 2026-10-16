import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../widgets/common.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  bool _expenseAlerts = true;
  bool _paymentReminders = true;
  bool _biometrics = false;

  @override
  Widget build(BuildContext context) {
    return ResponsiveBody(
      maxWidth: 820,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const PageHeading(
            title: 'Profile',
            subtitle: 'Your account and preferences',
          ),
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  Container(
                    width: 66,
                    height: 66,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: AppColors.primary,
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: const Text(
                      'HK',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  const SizedBox(width: 16),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Hardik Kumar',
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 18,
                          ),
                        ),
                        SizedBox(height: 4),
                        Text(
                          'hardik@example.com',
                          style: TextStyle(color: AppColors.muted),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => showMessage(
                      context,
                      'Profile editing will be available soon',
                    ),
                    icon: const Icon(Icons.edit_outlined),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          Text('Preferences', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 10),
          Card(
            child: Column(
              children: [
                SwitchListTile(
                  value: _expenseAlerts,
                  onChanged: (value) => setState(() => _expenseAlerts = value),
                  secondary: const IconBubble(
                    icon: Icons.notifications_outlined,
                  ),
                  title: const Text(
                    'Expense alerts',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: const Text('When someone adds or edits an expense'),
                ),
                const Divider(height: 1, indent: 74),
                SwitchListTile(
                  value: _paymentReminders,
                  onChanged: (value) =>
                      setState(() => _paymentReminders = value),
                  secondary: const IconBubble(icon: Icons.schedule_rounded),
                  title: const Text(
                    'Payment reminders',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: const Text(
                    'Friendly reminders for unsettled balances',
                  ),
                ),
                const Divider(height: 1, indent: 74),
                SwitchListTile(
                  value: _biometrics,
                  onChanged: (value) => setState(() => _biometrics = value),
                  secondary: const IconBubble(icon: Icons.fingerprint_rounded),
                  title: const Text(
                    'Biometric lock',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: const Text('Add another layer of privacy'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const IconBubble(icon: Icons.currency_rupee_rounded),
                  title: const Text(
                    'Default currency',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: const Text('Indian Rupee (INR)'),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: () => showMessage(context, 'Currency is set to INR'),
                ),
                const Divider(height: 1, indent: 74),
                ListTile(
                  leading: const IconBubble(icon: Icons.help_outline_rounded),
                  title: const Text(
                    'Help & support',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  trailing: const Icon(Icons.chevron_right_rounded),
                  onTap: () => showMessage(context, 'Support centre opened'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
