import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/dialogs.dart';
import 'add_expense_screen.dart';
import 'group_detail_screen.dart';
import 'settlement_screen.dart';

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppStateScope.of(context);
    return ResponsiveBody(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (MediaQuery.sizeOf(context).width < 900) ...[
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: AppColors.primary,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(
                    Icons.compare_arrows_rounded,
                    color: Colors.white,
                  ),
                ),
                const SizedBox(width: 10),
                const Text(
                  'SettleUp',
                  style: TextStyle(
                    fontSize: 21,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -.4,
                  ),
                ),
              ] else
                Text(
                  'Good afternoon, Hardik',
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
              const Spacer(),
              Stack(
                clipBehavior: Clip.none,
                children: [
                  IconButton.filledTonal(
                    onPressed: () => showNotifications(context),
                    icon: const Icon(Icons.notifications_none_rounded),
                    style: IconButton.styleFrom(
                      backgroundColor: Colors.white,
                      foregroundColor: AppColors.ink,
                    ),
                  ),
                  Positioned(
                    right: 6,
                    top: 5,
                    child: Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(
                        color: AppColors.negative,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 8),
              const CircleAvatar(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                child: Text(
                  'HK',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12),
                ),
              ),
            ],
          ),
          if (MediaQuery.sizeOf(context).width < 900) ...[
            const SizedBox(height: 27),
            Text(
              'Good afternoon, Hardik',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 7),
            const Text(
              'Here’s where your shared money stands.',
              style: TextStyle(color: AppColors.muted),
            ),
          ],
          const SizedBox(height: 22),
          LayoutBuilder(
            builder: (context, constraints) {
              final wide = constraints.maxWidth >= 760;
              final balance = _BalanceCard(state: state);
              final actions = _QuickActions(
                onAdd: () => Navigator.push(
                  context,
                  MaterialPageRoute<void>(
                    builder: (_) => const AddExpenseScreen(),
                  ),
                ),
                onCreate: () => showCreateGroupDialog(context),
                onSettle: () => Navigator.push(
                  context,
                  MaterialPageRoute<void>(
                    builder: (_) => const SettlementScreen(),
                  ),
                ),
              );
              if (!wide) {
                return Column(
                  children: [balance, const SizedBox(height: 16), actions],
                );
              }
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(flex: 5, child: balance),
                  const SizedBox(width: 18),
                  Expanded(flex: 3, child: actions),
                ],
              );
            },
          ),
          const SizedBox(height: 28),
          LayoutBuilder(
            builder: (context, constraints) {
              final groups = _GroupsPreview(groups: state.groups);
              final activity = _ActivityPreview(items: state.activities);
              if (constraints.maxWidth < 860) {
                return Column(
                  children: [groups, const SizedBox(height: 28), activity],
                );
              }
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(flex: 5, child: groups),
                  const SizedBox(width: 24),
                  Expanded(flex: 4, child: activity),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}

class _BalanceCard extends StatelessWidget {
  const _BalanceCard({required this.state});
  final AppState state;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(23),
    decoration: BoxDecoration(
      gradient: const LinearGradient(
        colors: [AppColors.primaryDark, AppColors.primary],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderRadius: BorderRadius.circular(24),
      boxShadow: [
        BoxShadow(
          color: AppColors.primary.withValues(alpha: .22),
          blurRadius: 24,
          offset: const Offset(0, 10),
        ),
      ],
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Row(
          children: [
            Text(
              'YOUR BALANCE',
              style: TextStyle(
                color: Colors.white70,
                fontWeight: FontWeight.w800,
                fontSize: 11,
                letterSpacing: 1.1,
              ),
            ),
            Spacer(),
            Icon(Icons.visibility_outlined, color: Colors.white70, size: 20),
          ],
        ),
        const SizedBox(height: 12),
        Text(
          money(state.overallBalance),
          style: const TextStyle(
            color: Colors.white,
            fontSize: 38,
            fontWeight: FontWeight.w800,
            letterSpacing: -1,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          'Overall, you are owed ${money(state.overallBalance)}',
          style: const TextStyle(color: Colors.white70, fontSize: 13),
        ),
        const SizedBox(height: 22),
        Container(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: .11),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Row(
            children: [
              _BalanceMetric(
                label: 'You owe',
                value: money(state.totalOwing),
                dot: const Color(0xFFFFB0A9),
              ),
              _BalanceMetric(
                label: 'You are owed',
                value: money(state.totalOwed),
                dot: const Color(0xFF8CE2C1),
              ),
              _BalanceMetric(
                label: 'Active groups',
                value: '${state.groups.length}',
                dot: Colors.white70,
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

class _BalanceMetric extends StatelessWidget {
  const _BalanceMetric({
    required this.label,
    required this.value,
    required this.dot,
  });
  final String label;
  final String value;
  final Color dot;
  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
            ),
            const SizedBox(width: 5),
            Flexible(
              child: Text(
                label,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: Colors.white60, fontSize: 10),
              ),
            ),
          ],
        ),
        const SizedBox(height: 5),
        Text(
          value,
          style: const TextStyle(
            color: Colors.white,
            fontSize: 15,
            fontWeight: FontWeight.w800,
          ),
        ),
      ],
    ),
  );
}

class _QuickActions extends StatelessWidget {
  const _QuickActions({
    required this.onAdd,
    required this.onCreate,
    required this.onSettle,
  });
  final VoidCallback onAdd;
  final VoidCallback onCreate;
  final VoidCallback onSettle;
  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Quick actions', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 15),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: onAdd,
              icon: const Icon(Icons.add_rounded),
              label: const Text('Add expense'),
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: onCreate,
              icon: const Icon(Icons.group_add_outlined),
              label: const Text('Create group'),
            ),
          ),
          Center(
            child: TextButton.icon(
              onPressed: onSettle,
              icon: const Icon(Icons.compare_arrows_rounded, size: 19),
              label: const Text('Settle up'),
            ),
          ),
        ],
      ),
    ),
  );
}

class _GroupsPreview extends StatelessWidget {
  const _GroupsPreview({required this.groups});
  final List<GroupInfo> groups;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      const SectionHeader(title: 'Your groups', action: 'View all'),
      const SizedBox(height: 8),
      ...groups
          .take(3)
          .map(
            (group) => Padding(
              padding: const EdgeInsets.only(bottom: 11),
              child: GroupCard(
                group: group,
                onTap: () => Navigator.push(
                  context,
                  MaterialPageRoute<void>(
                    builder: (_) => GroupDetailScreen(group: group),
                  ),
                ),
              ),
            ),
          ),
    ],
  );
}

class _ActivityPreview extends StatelessWidget {
  const _ActivityPreview({required this.items});
  final List<ActivityItem> items;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      const SectionHeader(title: 'Recent activity'),
      const SizedBox(height: 8),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(8),
          child: Column(
            children: items
                .take(4)
                .map(
                  (item) => ListTile(
                    leading: IconBubble(
                      icon: item.icon,
                      color: item.color,
                      background: item.color.withValues(alpha: .10),
                    ),
                    title: Text(
                      '${item.actor} ${item.action}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 14,
                      ),
                    ),
                    subtitle: Text(item.detail),
                    trailing: Text(
                      item.time,
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 10,
                      ),
                    ),
                  ),
                )
                .toList(),
          ),
        ),
      ),
    ],
  );
}
