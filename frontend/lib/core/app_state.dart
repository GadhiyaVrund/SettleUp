import 'package:flutter/material.dart';

import 'models.dart';

class AppState extends ChangeNotifier {
  AppState._({
    required this.groups,
    required this.expenses,
    required this.activities,
    required this.payments,
  });

  factory AppState.seeded() {
    const hardik = Member('Hardik', 'HK', Color(0xFF4255D4));
    const rahul = Member('Rahul', 'RS', Color(0xFFEF8D51));
    const priya = Member('Priya', 'PM', Color(0xFF9B62CB));
    const karan = Member('Karan', 'KP', Color(0xFF2F9B7C));
    const neha = Member('Neha', 'NS', Color(0xFFE15F78));
    final members = [hardik, rahul, priya, karan, neha];
    return AppState._(
      groups: [
        GroupInfo(
          name: 'Goa Trip',
          emoji: '🌴',
          members: members,
          balance: 850,
          kind: BalanceKind.owed,
          totalExpenses: 12450,
        ),
        GroupInfo(
          name: 'Flat Expenses',
          emoji: '🏠',
          members: members.take(4).toList(),
          balance: 450,
          kind: BalanceKind.owing,
          totalExpenses: 8340,
        ),
        GroupInfo(
          name: 'Project Team',
          emoji: '💼',
          members: [...members, const Member('Aman', 'AV', Color(0xFF607D8B))],
          balance: 0,
          kind: BalanceKind.settled,
          totalExpenses: 5200,
        ),
        GroupInfo(
          name: 'Sunday Football',
          emoji: '⚽',
          members: members,
          balance: 400,
          kind: BalanceKind.owed,
          totalExpenses: 3100,
        ),
      ],
      expenses: [
        const Expense(
          title: 'Beach Dinner',
          amount: 2400,
          paidBy: 'Rahul',
          yourShare: 480,
          icon: Icons.restaurant_rounded,
          date: 'Today, 8:30 PM',
        ),
        const Expense(
          title: 'Hotel',
          amount: 5000,
          paidBy: 'You',
          yourShare: 1000,
          icon: Icons.hotel_rounded,
          date: 'Yesterday',
          isYours: true,
        ),
        const Expense(
          title: 'Airport Taxi',
          amount: 800,
          paidBy: 'Priya',
          yourShare: 160,
          icon: Icons.local_taxi_rounded,
          date: '12 Aug',
        ),
        const Expense(
          title: 'Water Sports',
          amount: 1500,
          paidBy: 'Karan',
          yourShare: 300,
          icon: Icons.surfing_rounded,
          date: '11 Aug',
        ),
      ],
      activities: const [
        ActivityItem(
          actor: 'Rahul',
          action: 'added',
          detail: 'Dinner • ₹1,200',
          time: '12 min ago',
          icon: Icons.receipt_long_rounded,
          color: Color(0xFF4255D4),
        ),
        ActivityItem(
          actor: 'You',
          action: 'paid',
          detail: 'Hotel • ₹3,500',
          time: 'Yesterday',
          icon: Icons.credit_card_rounded,
          color: Color(0xFF138A61),
        ),
        ActivityItem(
          actor: 'Priya',
          action: 'settled',
          detail: '₹450 with you',
          time: 'Mon',
          icon: Icons.check_circle_rounded,
          color: Color(0xFF9B62CB),
        ),
      ],
      payments: [
        SettlementPayment(from: hardik, to: rahul, amount: 450),
        SettlementPayment(from: priya, to: hardik, amount: 850),
        SettlementPayment(from: karan, to: rahul, amount: 300),
      ],
    );
  }

  final List<GroupInfo> groups;
  final List<Expense> expenses;
  final List<ActivityItem> activities;
  final List<SettlementPayment> payments;

  double get overallBalance => 1250;
  double get totalOwed => 2000;
  double get totalOwing => 750;
  int get completedPayments =>
      payments.where((payment) => payment.isPaid).length;

  void addExpense({
    required String title,
    required double amount,
    required String paidBy,
    required int participantCount,
  }) {
    final share = amount / participantCount;
    expenses.insert(
      0,
      Expense(
        title: title,
        amount: amount,
        paidBy: paidBy,
        yourShare: share,
        icon: Icons.receipt_long_rounded,
        date: 'Just now',
        isYours: paidBy == 'You',
      ),
    );
    groups.first.totalExpenses += amount;
    activities.insert(
      0,
      ActivityItem(
        actor: paidBy == 'You' ? 'You' : paidBy,
        action: 'added',
        detail: '$title • ${money(amount)}',
        time: 'Just now',
        icon: Icons.receipt_long_rounded,
        color: const Color(0xFF4255D4),
      ),
    );
    notifyListeners();
  }

  void addGroup(String name, String emoji) {
    groups.insert(
      0,
      GroupInfo(
        name: name,
        emoji: emoji,
        members: [groups.first.members.first],
        balance: 0,
        kind: BalanceKind.settled,
        totalExpenses: 0,
      ),
    );
    notifyListeners();
  }

  void togglePayment(SettlementPayment payment) {
    payment.isPaid = !payment.isPaid;
    notifyListeners();
  }
}

class AppStateScope extends InheritedNotifier<AppState> {
  const AppStateScope({
    super.key,
    required AppState notifier,
    required super.child,
  }) : super(notifier: notifier);

  static AppState of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AppStateScope>();
    assert(scope != null, 'No AppStateScope found');
    return scope!.notifier!;
  }
}
