import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../core/theme.dart';
import '../widgets/common.dart';

class ActivityScreen extends StatelessWidget {
  const ActivityScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final items = AppStateScope.of(context).activities;
    return ResponsiveBody(
      maxWidth: 820,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const PageHeading(
            title: 'Activity',
            subtitle: 'Everything that happened across your groups',
          ),
          const SizedBox(height: 24),
          Card(
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Column(
                children: [
                  for (var i = 0; i < items.length; i++) ...[
                    ListTile(
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 18,
                        vertical: 8,
                      ),
                      leading: IconBubble(
                        icon: items[i].icon,
                        color: items[i].color,
                        background: items[i].color.withValues(alpha: .1),
                        size: 48,
                      ),
                      title: Text(
                        '${items[i].actor} ${items[i].action}',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: Padding(
                        padding: const EdgeInsets.only(top: 3),
                        child: Text(items[i].detail),
                      ),
                      trailing: Text(
                        items[i].time,
                        style: const TextStyle(
                          color: AppColors.muted,
                          fontSize: 11,
                        ),
                      ),
                    ),
                    if (i < items.length - 1)
                      const Divider(indent: 82, height: 1),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
