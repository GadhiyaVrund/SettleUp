import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../core/theme.dart';

Future<void> showCreateGroupDialog(BuildContext context) async {
  final controller = TextEditingController();
  var emoji = '🎒';
  await showDialog<void>(
    context: context,
    builder: (dialogContext) => StatefulBuilder(
      builder: (context, setModalState) => AlertDialog(
        backgroundColor: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        title: const Text('Create a group'),
        content: SizedBox(
          width: 420,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Choose an icon',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                children: ['🎒', '✈️', '🏠', '🎉', '💼'].map((item) {
                  final selected = emoji == item;
                  return InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: () => setModalState(() => emoji = item),
                    child: Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: selected
                            ? AppColors.primarySoft
                            : AppColors.canvas,
                        borderRadius: BorderRadius.circular(12),
                        border: selected
                            ? Border.all(color: AppColors.primary)
                            : null,
                      ),
                      child: Text(item, style: const TextStyle(fontSize: 22)),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 20),
              TextField(
                controller: controller,
                autofocus: true,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                  labelText: 'Group name',
                  hintText: 'e.g. Weekend trip',
                ),
              ),
            ],
          ),
        ),
        actionsPadding: const EdgeInsets.fromLTRB(24, 0, 24, 22),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              final name = controller.text.trim();
              if (name.isEmpty) return;
              AppStateScope.of(context).addGroup(name, emoji);
              Navigator.pop(dialogContext);
              ScaffoldMessenger.of(
                context,
              ).showSnackBar(SnackBar(content: Text('$name created')));
            },
            child: const Text('Create group'),
          ),
        ],
      ),
    ),
  );
  controller.dispose();
}

void showNotifications(BuildContext context) {
  showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    backgroundColor: Colors.white,
    constraints: const BoxConstraints(maxWidth: 620),
    builder: (context) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(22, 4, 22, 28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Notifications',
              style: Theme.of(context).textTheme.headlineSmall,
            ),
            const SizedBox(height: 18),
            const ListTile(
              contentPadding: EdgeInsets.zero,
              leading: CircleAvatar(
                backgroundColor: AppColors.primarySoft,
                child: Icon(
                  Icons.receipt_long_rounded,
                  color: AppColors.primary,
                ),
              ),
              title: Text(
                'Rahul added Beach Dinner',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text('Your share is ₹480 • 12 min ago'),
            ),
            const Divider(),
            const ListTile(
              contentPadding: EdgeInsets.zero,
              leading: CircleAvatar(
                backgroundColor: AppColors.positiveSoft,
                child: Icon(Icons.check_rounded, color: AppColors.positive),
              ),
              title: Text(
                'Priya settled with you',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text('₹450 received • Monday'),
            ),
          ],
        ),
      ),
    ),
  );
}
