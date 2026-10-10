import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import 'add_expense_screen.dart';
import 'settlement_screen.dart';

class GroupDetailScreen extends StatefulWidget {
  const GroupDetailScreen({super.key, required this.group});
  final GroupInfo group;

  @override
  State<GroupDetailScreen> createState() => _GroupDetailScreenState();
}

class _GroupDetailScreenState extends State<GroupDetailScreen> {
  int _filter = 0;

  @override
  Widget build(BuildContext context) {
    final state = AppStateScope.of(context);
    final expenses = state.expenses.where((expense) {
      if (_filter == 1) return expense.isYours;
      if (_filter == 2) return !expense.isYours;
      return true;
    }).toList();
    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppColors.canvas,
        surfaceTintColor: Colors.transparent,
        title: Text(
          '${widget.group.name} ${widget.group.emoji}',
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.more_horiz_rounded),
            onSelected: (value) => showMessage(
              context,
              value == 'members'
                  ? 'Member management opened'
                  : 'Group settings opened',
            ),
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'members', child: Text('Manage members')),
              PopupMenuItem(value: 'settings', child: Text('Group settings')),
            ],
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: ResponsiveBody(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                AvatarStack(members: widget.group.members),
                const SizedBox(width: 12),
                Text(
                  '${widget.group.members.length} members',
                  style: const TextStyle(
                    color: AppColors.muted,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 22),
            LayoutBuilder(
              builder: (context, constraints) {
                final summary = _SummaryCard(group: widget.group);
                final simplify = _SimplifyCard(
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute<void>(
                      builder: (_) => const SettlementScreen(),
                    ),
                  ),
                );
                if (constraints.maxWidth < 780) {
                  return Column(
                    children: [summary, const SizedBox(height: 16), simplify],
                  );
                }
                return Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(child: summary),
                    const SizedBox(width: 18),
                    Expanded(child: simplify),
                  ],
                );
              },
            ),
            const SizedBox(height: 28),
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Expenses',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ),
                SegmentedButton<int>(
                  segments: const [
                    ButtonSegment(value: 0, label: Text('All')),
                    ButtonSegment(value: 1, label: Text('You')),
                    ButtonSegment(value: 2, label: Text('Others')),
                  ],
                  selected: {_filter},
                  showSelectedIcon: false,
                  style: const ButtonStyle(
                    visualDensity: VisualDensity.compact,
                  ),
                  onSelectionChanged: (selection) =>
                      setState(() => _filter = selection.first),
                ),
              ],
            ),
            const SizedBox(height: 12),
            if (expenses.isEmpty)
              const Card(
                child: EmptyState(
                  icon: Icons.receipt_long_outlined,
                  title: 'No expenses here',
                  body: 'Try another filter or add a new expense.',
                ),
              )
            else
              Card(
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 5),
                  child: Column(
                    children: [
                      for (var i = 0; i < expenses.length; i++) ...[
                        _ExpenseRow(expense: expenses[i]),
                        if (i < expenses.length - 1)
                          const Divider(indent: 78, height: 1),
                      ],
                    ],
                  ),
                ),
              ),
            const SizedBox(height: 88),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => Navigator.push(
          context,
          MaterialPageRoute<void>(builder: (_) => const AddExpenseScreen()),
        ),
        backgroundColor: AppColors.primary,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add_rounded),
        label: const Text(
          'Add expense',
          style: TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.group});
  final GroupInfo group;
  @override
  Widget build(BuildContext context) {
    final positive = group.kind != BalanceKind.owing;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(22),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const IconBubble(icon: Icons.account_balance_wallet_outlined),
                const Spacer(),
                Text(
                  '${money(group.totalExpenses)} total',
                  style: const TextStyle(
                    color: AppColors.muted,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            const Text(
              'Your balance',
              style: TextStyle(
                color: AppColors.muted,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 5),
            Text(
              '${positive ? '+' : '-'}${money(group.balance)}',
              style: TextStyle(
                color: positive ? AppColors.positive : AppColors.negative,
                fontSize: 30,
                fontWeight: FontWeight.w800,
                letterSpacing: -.6,
              ),
            ),
            const SizedBox(height: 3),
            Text(
              positive
                  ? 'You are owed ${money(group.balance)}'
                  : 'You owe ${money(group.balance)}',
              style: const TextStyle(color: AppColors.muted),
            ),
          ],
        ),
      ),
    );
  }
}

class _SimplifyCard extends StatelessWidget {
  const _SimplifyCard({required this.onTap});
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(22),
    decoration: BoxDecoration(
      color: AppColors.primarySoft,
      borderRadius: BorderRadius.circular(22),
      border: Border.all(color: AppColors.primary.withValues(alpha: .22)),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Row(
          children: [
            Icon(Icons.auto_awesome_rounded, color: AppColors.primary),
            SizedBox(width: 9),
            Expanded(
              child: Text(
                'Simplify group payments',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: AppColors.primaryDark,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 9),
        const Text(
          'Reduce multiple repayments into fewer, clearer transactions.',
          style: TextStyle(color: AppColors.muted, height: 1.4),
        ),
        const SizedBox(height: 15),
        const Row(
          children: [
            Text('7 repayments', style: TextStyle(fontWeight: FontWeight.w700)),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: 8),
              child: Icon(
                Icons.arrow_forward_rounded,
                color: AppColors.primary,
                size: 18,
              ),
            ),
            Text(
              '3 repayments',
              style: TextStyle(
                color: AppColors.positive,
                fontWeight: FontWeight.w800,
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        SizedBox(
          width: double.infinity,
          child: FilledButton(
            onPressed: onTap,
            child: const Text('View settlement plan'),
          ),
        ),
      ],
    ),
  );
}

class _ExpenseRow extends StatelessWidget {
  const _ExpenseRow({required this.expense});
  final Expense expense;
  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
    leading: IconBubble(icon: expense.icon),
    title: Row(
      children: [
        Expanded(
          child: Text(
            expense.title,
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
        ),
        Text(
          money(expense.amount),
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
      ],
    ),
    subtitle: Padding(
      padding: const EdgeInsets.only(top: 5),
      child: Wrap(
        spacing: 8,
        runSpacing: 3,
        children: [
          Text(
            'Paid by ${expense.paidBy}',
            style: const TextStyle(color: AppColors.muted),
          ),
          const Text('•', style: TextStyle(color: AppColors.border)),
          Text(
            'Your share ${money(expense.yourShare)}',
            style: const TextStyle(color: AppColors.muted),
          ),
          const Text('•', style: TextStyle(color: AppColors.border)),
          Text(expense.date, style: const TextStyle(color: AppColors.muted)),
        ],
      ),
    ),
  );
}
