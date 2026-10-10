import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';

class SettlementScreen extends StatelessWidget {
  const SettlementScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppStateScope.of(context);
    final completed = state.completedPayments;
    final total = state.payments.length;
    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppColors.canvas,
        surfaceTintColor: Colors.transparent,
        title: const Text(
          'Settlement plan',
          style: TextStyle(fontWeight: FontWeight.w800),
        ),
        actions: [
          IconButton(
            onPressed: () => _showCalculation(context),
            icon: const Icon(Icons.info_outline_rounded),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: ResponsiveBody(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'GOA TRIP',
              style: TextStyle(
                color: AppColors.primary,
                fontSize: 11,
                fontWeight: FontWeight.w800,
                letterSpacing: 1,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Fewer payments. Same result.',
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 7),
            const Text(
              'We simplified everyone’s final balance into the clearest payment plan.',
              style: TextStyle(color: AppColors.muted),
            ),
            const SizedBox(height: 22),
            _OptimisationCard(completed: completed, total: total),
            const SizedBox(height: 28),
            LayoutBuilder(
              builder: (context, constraints) {
                final payments = _PaymentsList(state: state);
                final side = _ExplanationAndProgress(
                  completed: completed,
                  total: total,
                  onCalculation: () => _showCalculation(context),
                );
                if (constraints.maxWidth < 860) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [payments, const SizedBox(height: 24), side],
                  );
                }
                return Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(flex: 5, child: payments),
                    const SizedBox(width: 24),
                    Expanded(flex: 4, child: side),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }

  void _showCalculation(BuildContext context) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      constraints: const BoxConstraints(maxWidth: 700),
      builder: (context) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(22, 4, 22, 28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'How the plan is calculated',
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 10),
              const Text(
                'SettleUp adds what each person paid, subtracts their share, then uses only the final balances. Intermediate debts can cancel out.',
                style: TextStyle(color: AppColors.muted, height: 1.5),
              ),
              const SizedBox(height: 20),
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: AppColors.canvas,
                  borderRadius: BorderRadius.circular(18),
                ),
                child: const Column(
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: _ExamplePerson(name: 'A', amount: 'owes ₹500'),
                        ),
                        Icon(
                          Icons.arrow_forward_rounded,
                          color: AppColors.muted,
                        ),
                        Expanded(
                          child: _ExamplePerson(
                            name: 'B',
                            amount: 'owes C ₹500',
                          ),
                        ),
                      ],
                    ),
                    SizedBox(height: 15),
                    Row(
                      children: [
                        Icon(
                          Icons.auto_awesome_rounded,
                          color: AppColors.primary,
                        ),
                        SizedBox(width: 9),
                        Expanded(
                          child: Text(
                            'Simplified to A → C • ₹500',
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              color: AppColors.primary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ExamplePerson extends StatelessWidget {
  const _ExamplePerson({required this.name, required this.amount});
  final String name;
  final String amount;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      CircleAvatar(
        backgroundColor: AppColors.primarySoft,
        child: Text(
          name,
          style: const TextStyle(
            color: AppColors.primary,
            fontWeight: FontWeight.w800,
          ),
        ),
      ),
      const SizedBox(height: 5),
      Text(
        amount,
        textAlign: TextAlign.center,
        style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
      ),
    ],
  );
}

class _OptimisationCard extends StatelessWidget {
  const _OptimisationCard({required this.completed, required this.total});
  final int completed;
  final int total;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(24),
    decoration: BoxDecoration(
      gradient: const LinearGradient(
        colors: [AppColors.primaryDark, AppColors.primary],
      ),
      borderRadius: BorderRadius.circular(24),
      boxShadow: [
        BoxShadow(
          color: AppColors.primary.withValues(alpha: .2),
          blurRadius: 24,
          offset: const Offset(0, 10),
        ),
      ],
    ),
    child: LayoutBuilder(
      builder: (context, constraints) {
        final compact = constraints.maxWidth < 560;
        final summary = Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.auto_awesome_rounded,
                  color: Color(0xFFAEB9FF),
                  size: 19,
                ),
                SizedBox(width: 8),
                Text(
                  'OPTIMISED SETTLEMENT',
                  style: TextStyle(
                    color: Colors.white70,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            const Text(
              '₹8,650',
              style: TextStyle(
                color: Colors.white,
                fontSize: 34,
                fontWeight: FontWeight.w800,
                letterSpacing: -.8,
              ),
            ),
            const Text(
              'total group spending',
              style: TextStyle(color: Colors.white60),
            ),
          ],
        );
        final comparison = Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: .11),
            borderRadius: BorderRadius.circular(18),
          ),
          child: const Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Column(
                children: [
                  Text(
                    '7',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 26,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Text(
                    'before',
                    style: TextStyle(color: Colors.white60, fontSize: 11),
                  ),
                ],
              ),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: 17),
                child: Icon(Icons.arrow_forward_rounded, color: Colors.white70),
              ),
              Column(
                children: [
                  Text(
                    '3',
                    style: TextStyle(
                      color: Color(0xFF8CE2C1),
                      fontSize: 26,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Text(
                    'now',
                    style: TextStyle(color: Colors.white60, fontSize: 11),
                  ),
                ],
              ),
            ],
          ),
        );
        if (compact) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              summary,
              const SizedBox(height: 18),
              comparison,
              const SizedBox(height: 13),
              const Text(
                '✓ 4 unnecessary transactions removed',
                style: TextStyle(
                  color: Color(0xFF8CE2C1),
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          );
        }
        return Row(
          children: [
            Expanded(child: summary),
            comparison,
            const SizedBox(width: 18),
            const Flexible(
              child: Text(
                '4 unnecessary\ntransactions removed',
                style: TextStyle(
                  color: Color(0xFF8CE2C1),
                  fontWeight: FontWeight.w700,
                  height: 1.4,
                ),
              ),
            ),
          ],
        );
      },
    ),
  );
}

class _PaymentsList extends StatelessWidget {
  const _PaymentsList({required this.state});
  final AppState state;
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        'Recommended payments',
        style: Theme.of(context).textTheme.titleLarge,
      ),
      const SizedBox(height: 4),
      const Text(
        'Complete these payments in any order.',
        style: TextStyle(color: AppColors.muted, fontSize: 12),
      ),
      const SizedBox(height: 12),
      ...state.payments.map(
        (payment) => Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: _PaymentCard(
            payment: payment,
            onToggle: () => state.togglePayment(payment),
          ),
        ),
      ),
    ],
  );
}

class _PaymentCard extends StatelessWidget {
  const _PaymentCard({required this.payment, required this.onToggle});
  final SettlementPayment payment;
  final VoidCallback onToggle;
  @override
  Widget build(BuildContext context) => AnimatedContainer(
    duration: const Duration(milliseconds: 250),
    decoration: BoxDecoration(
      color: payment.isPaid ? AppColors.positiveSoft : Colors.white,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(
        color: payment.isPaid
            ? AppColors.positive.withValues(alpha: .3)
            : AppColors.border,
      ),
    ),
    padding: const EdgeInsets.all(18),
    child: Column(
      children: [
        Row(
          children: [
            AppAvatar(member: payment.from, radius: 22),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                payment.from.name,
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
            ),
            Container(
              padding: const EdgeInsets.all(7),
              decoration: BoxDecoration(
                color: AppColors.primarySoft,
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(
                Icons.arrow_forward_rounded,
                color: AppColors.primary,
                size: 19,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                payment.to.name,
                textAlign: TextAlign.end,
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
            ),
            const SizedBox(width: 10),
            AppAvatar(member: payment.to, radius: 22),
          ],
        ),
        const SizedBox(height: 15),
        Row(
          children: [
            Text(
              money(payment.amount),
              style: TextStyle(
                color: payment.isPaid ? AppColors.positive : AppColors.ink,
                fontSize: 23,
                fontWeight: FontWeight.w800,
              ),
            ),
            const Spacer(),
            if (payment.isPaid)
              TextButton.icon(
                onPressed: onToggle,
                icon: const Icon(
                  Icons.check_circle_rounded,
                  color: AppColors.positive,
                ),
                label: const Text(
                  'Paid',
                  style: TextStyle(
                    color: AppColors.positive,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              )
            else
              FilledButton(
                onPressed: onToggle,
                style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
                child: const Text('Mark as paid'),
              ),
          ],
        ),
      ],
    ),
  );
}

class _ExplanationAndProgress extends StatelessWidget {
  const _ExplanationAndProgress({
    required this.completed,
    required this.total,
    required this.onCalculation,
  });
  final int completed;
  final int total;
  final VoidCallback onCalculation;
  @override
  Widget build(BuildContext context) {
    final done = completed == total;
    return Column(
      children: [
        AnimatedContainer(
          duration: const Duration(milliseconds: 300),
          width: double.infinity,
          padding: const EdgeInsets.all(21),
          decoration: BoxDecoration(
            color: done ? AppColors.positiveSoft : Colors.white,
            borderRadius: BorderRadius.circular(22),
            border: Border.all(
              color: done
                  ? AppColors.positive.withValues(alpha: .35)
                  : AppColors.border,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (done) ...[
                const Text('🎉', style: TextStyle(fontSize: 30)),
                const SizedBox(height: 8),
                const Text(
                  'Everyone is settled up!',
                  style: TextStyle(
                    color: AppColors.positive,
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ] else ...[
                Text(
                  'Settlement progress',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  '$completed of $total payments completed',
                  style: const TextStyle(color: AppColors.muted),
                ),
              ],
              const SizedBox(height: 15),
              ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: LinearProgressIndicator(
                  value: total == 0 ? 0 : completed / total,
                  minHeight: 9,
                  backgroundColor: AppColors.border,
                  color: AppColors.positive,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(21),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    IconBubble(icon: Icons.lightbulb_outline_rounded),
                    SizedBox(width: 11),
                    Expanded(
                      child: Text(
                        'How does this work?',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                const Text(
                  'SettleUp calculates each member’s final balance and removes intermediate debts, so everyone settles with fewer payments.',
                  style: TextStyle(color: AppColors.muted, height: 1.5),
                ),
                const SizedBox(height: 8),
                TextButton(
                  onPressed: onCalculation,
                  child: const Text('See calculation'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
