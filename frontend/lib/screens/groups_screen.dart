import 'package:flutter/material.dart';

import '../core/app_state.dart';
import '../core/theme.dart';
import '../widgets/common.dart';
import '../widgets/dialogs.dart';
import 'group_detail_screen.dart';

class GroupsScreen extends StatefulWidget {
  const GroupsScreen({super.key});

  @override
  State<GroupsScreen> createState() => _GroupsScreenState();
}

class _GroupsScreenState extends State<GroupsScreen> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final state = AppStateScope.of(context);
    final groups = state.groups
        .where(
          (group) => group.name.toLowerCase().contains(_query.toLowerCase()),
        )
        .toList();
    return ResponsiveBody(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PageHeading(
            title: 'Groups',
            subtitle: 'All your shared expenses in one place',
            trailing: MediaQuery.sizeOf(context).width >= 600
                ? FilledButton.icon(
                    onPressed: () => showCreateGroupDialog(context),
                    icon: const Icon(Icons.add_rounded),
                    label: const Text('Create group'),
                  )
                : IconButton.filled(
                    onPressed: () => showCreateGroupDialog(context),
                    icon: const Icon(Icons.add_rounded),
                  ),
          ),
          const SizedBox(height: 24),
          TextField(
            onChanged: (value) => setState(() => _query = value),
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search_rounded, color: AppColors.muted),
              hintText: 'Search groups',
            ),
          ),
          const SizedBox(height: 20),
          if (groups.isEmpty)
            const Card(
              child: EmptyState(
                icon: Icons.search_off_rounded,
                title: 'No groups found',
                body: 'Try a different group name.',
              ),
            )
          else
            LayoutBuilder(
              builder: (context, constraints) {
                final columns = constraints.maxWidth >= 900 ? 2 : 1;
                final width = columns == 2
                    ? (constraints.maxWidth - 14) / 2
                    : constraints.maxWidth;
                return Wrap(
                  spacing: 14,
                  runSpacing: 14,
                  children: groups
                      .map(
                        (group) => SizedBox(
                          width: width,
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
                      )
                      .toList(),
                );
              },
            ),
        ],
      ),
    );
  }
}
