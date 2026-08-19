import 'package:flutter/material.dart';

enum BalanceKind { owed, owing, settled }

class Member {
  const Member(this.name, this.initials, this.color);
  final String name;
  final String initials;
  final Color color;
}

class GroupInfo {
  GroupInfo({
    required this.name,
    required this.emoji,
    required this.members,
    required this.balance,
    required this.kind,
    required this.totalExpenses,
  });
  final String name;
  final String emoji;
  final List<Member> members;
  double balance;
  BalanceKind kind;
  double totalExpenses;
}

class Expense {
  const Expense({
    required this.title,
    required this.amount,
    required this.paidBy,
    required this.yourShare,
    required this.icon,
    required this.date,
    this.isYours = false,
  });
  final String title;
  final double amount;
  final String paidBy;
  final double yourShare;
  final IconData icon;
  final String date;
  final bool isYours;
}

class ActivityItem {
  const ActivityItem({
    required this.actor,
    required this.action,
    required this.detail,
    required this.time,
    required this.icon,
    required this.color,
  });
  final String actor;
  final String action;
  final String detail;
  final String time;
  final IconData icon;
  final Color color;
}

class SettlementPayment {
  SettlementPayment({
    required this.from,
    required this.to,
    required this.amount,
  });
  final Member from;
  final Member to;
  final double amount;
  bool isPaid = false;
}

String money(num value, {bool decimals = false}) {
  final digits = value.abs().toStringAsFixed(decimals ? 2 : 0);
  final parts = digits.split('.');
  final raw = parts.first;
  final buffer = StringBuffer();
  for (var i = 0; i < raw.length; i++) {
    if (i > 0 && (raw.length - i) % 3 == 0) buffer.write(',');
    buffer.write(raw[i]);
  }
  if (parts.length > 1) buffer.write('.${parts.last}');
  return '₹$buffer';
}
