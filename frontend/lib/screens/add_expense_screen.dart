import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/app_state.dart';
import '../core/models.dart';
import '../core/theme.dart';
import '../widgets/common.dart';

enum SplitMode { equally, custom, percentage, shares }

class AddExpenseScreen extends StatefulWidget {
  const AddExpenseScreen({super.key});

  @override
  State<AddExpenseScreen> createState() => _AddExpenseScreenState();
}

class _AddExpenseScreenState extends State<AddExpenseScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _amountController = TextEditingController();
  String _paidBy = 'You';
  SplitMode _mode = SplitMode.equally;
  bool _moreOptions = false;
  late List<bool> _selected;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _selected =
        _selectedOrNull ??
        List.filled(
          AppStateScope.of(context).groups.first.members.length,
          true,
        );
  }

  List<bool>? _selectedOrNull;

  @override
  void dispose() {
    _nameController.dispose();
    _amountController.dispose();
    super.dispose();
  }

  double get _amount =>
      double.tryParse(_amountController.text.replaceAll(',', '')) ?? 0;
  int get _count => _selected.where((selected) => selected).length;

  void _toggleMember(int index, bool selected) {
    if (!selected && _count == 1) return;
    setState(() {
      _selected[index] = selected;
      _selectedOrNull = _selected;
    });
  }

  void _submit() {
    if (!_formKey.currentState!.validate()) return;
    AppStateScope.of(context).addExpense(
      title: _nameController.text.trim(),
      amount: _amount,
      paidBy: _paidBy,
      participantCount: _count,
    );
    Navigator.pop(context);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Expense added and balances updated')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final members = AppStateScope.of(context).groups.first.members;
    final perPerson = _count == 0 ? 0 : _amount / _count;
    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppColors.canvas,
        surfaceTintColor: Colors.transparent,
        title: const Text(
          'Add expense',
          style: TextStyle(fontWeight: FontWeight.w800),
        ),
      ),
      body: Form(
        key: _formKey,
        child: ResponsiveBody(
          maxWidth: 760,
          bottomPadding: 110,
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
              const SizedBox(height: 15),
              TextFormField(
                controller: _nameController,
                textCapitalization: TextCapitalization.sentences,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                ),
                decoration: const InputDecoration(
                  hintText: 'What was this expense for?',
                  prefixIcon: Icon(Icons.edit_note_rounded),
                ),
                validator: (value) => value == null || value.trim().isEmpty
                    ? 'Add a short expense name'
                    : null,
              ),
              const SizedBox(height: 18),
              Container(
                padding: const EdgeInsets.fromLTRB(20, 18, 20, 16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'AMOUNT',
                      style: TextStyle(
                        color: AppColors.muted,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1,
                      ),
                    ),
                    TextFormField(
                      controller: _amountController,
                      onChanged: (_) => setState(() {}),
                      keyboardType: const TextInputType.numberWithOptions(
                        decimal: true,
                      ),
                      inputFormatters: [
                        FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]')),
                      ],
                      style: const TextStyle(
                        fontSize: 38,
                        height: 1.2,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -1,
                      ),
                      decoration: const InputDecoration(
                        prefixText: '₹ ',
                        prefixStyle: TextStyle(
                          fontSize: 34,
                          fontWeight: FontWeight.w700,
                          color: AppColors.ink,
                        ),
                        hintText: '0',
                        filled: false,
                        border: InputBorder.none,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                        contentPadding: EdgeInsets.symmetric(vertical: 7),
                      ),
                      validator: (_) => _amount <= 0
                          ? 'Enter an amount greater than zero'
                          : null,
                    ),
                    const Row(
                      children: [
                        Icon(
                          Icons.info_outline_rounded,
                          color: AppColors.muted,
                          size: 15,
                        ),
                        SizedBox(width: 5),
                        Text(
                          'Currency: Indian Rupee (INR)',
                          style: TextStyle(
                            color: AppColors.muted,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 23),
              Text('Paid by', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: _paidBy,
                items: ['You', ...members.skip(1).map((member) => member.name)]
                    .map(
                      (name) => DropdownMenuItem(
                        value: name,
                        child: Text(
                          name,
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                      ),
                    )
                    .toList(),
                onChanged: (value) => setState(() => _paidBy = value ?? 'You'),
                decoration: const InputDecoration(
                  prefixIcon: Icon(
                    Icons.account_circle_outlined,
                    color: AppColors.primary,
                  ),
                ),
              ),
              const SizedBox(height: 23),
              Text(
                'Split between',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 4),
              const Text(
                'Everyone is selected by default',
                style: TextStyle(color: AppColors.muted, fontSize: 12),
              ),
              const SizedBox(height: 10),
              Card(
                child: Column(
                  children: [
                    for (var i = 0; i < members.length; i++) ...[
                      CheckboxListTile(
                        value: _selected[i],
                        onChanged: (value) => _toggleMember(i, value ?? false),
                        secondary: AppAvatar(member: members[i]),
                        title: Text(
                          i == 0 ? 'Hardik (you)' : members[i].name,
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                        controlAffinity: ListTileControlAffinity.trailing,
                        activeColor: AppColors.primary,
                      ),
                      if (i < members.length - 1)
                        const Divider(height: 1, indent: 72),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 23),
              Text(
                'Split method',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: SegmentedButton<SplitMode>(
                  segments: const [
                    ButtonSegment(
                      value: SplitMode.equally,
                      label: Text('Equally'),
                    ),
                    ButtonSegment(
                      value: SplitMode.custom,
                      label: Text('Custom'),
                    ),
                    ButtonSegment(
                      value: SplitMode.percentage,
                      label: Text('Percentage'),
                    ),
                    ButtonSegment(
                      value: SplitMode.shares,
                      label: Text('Shares'),
                    ),
                  ],
                  selected: {_mode},
                  showSelectedIcon: false,
                  onSelectionChanged: (selection) {
                    setState(() => _mode = selection.first);
                    if (_mode != SplitMode.equally) {
                      showMessage(
                        context,
                        '${_mode.name[0].toUpperCase()}${_mode.name.substring(1)} split selected',
                      );
                    }
                  },
                ),
              ),
              const SizedBox(height: 18),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: AppColors.positiveSoft,
                  borderRadius: BorderRadius.circular(17),
                ),
                child: Column(
                  children: [
                    Text(
                      '${money(perPerson, decimals: perPerson % 1 != 0)} per person',
                      style: const TextStyle(
                        color: AppColors.positive,
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      'Split equally between $_count people',
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              Card(
                child: ExpansionTile(
                  initiallyExpanded: _moreOptions,
                  onExpansionChanged: (value) =>
                      setState(() => _moreOptions = value),
                  leading: const Icon(
                    Icons.tune_rounded,
                    color: AppColors.primary,
                  ),
                  title: const Text(
                    'More options',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: const Text('Date, category, notes and receipt'),
                  childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 18),
                  children: const [
                    TextField(
                      readOnly: true,
                      decoration: InputDecoration(
                        labelText: 'Date',
                        prefixIcon: Icon(Icons.calendar_today_outlined),
                        hintText: 'Today',
                      ),
                    ),
                    SizedBox(height: 12),
                    TextField(
                      decoration: InputDecoration(
                        labelText: 'Notes',
                        prefixIcon: Icon(Icons.notes_rounded),
                        hintText: 'Add an optional note',
                      ),
                    ),
                    SizedBox(height: 12),
                    _ReceiptButton(),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Container(
          height: 76,
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 12),
          decoration: const BoxDecoration(
            color: Colors.white,
            border: Border(top: BorderSide(color: AppColors.border)),
          ),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 760),
              child: SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: _submit,
                  icon: const Icon(Icons.check_rounded),
                  label: Text(
                    _amount > 0
                        ? 'Add ${money(_amount)} expense'
                        : 'Add expense',
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ReceiptButton extends StatelessWidget {
  const _ReceiptButton();
  @override
  Widget build(BuildContext context) => SizedBox(
    width: double.infinity,
    child: OutlinedButton.icon(
      onPressed: () => showMessage(context, 'Receipt picker opened'),
      icon: const Icon(Icons.attach_file_rounded),
      label: const Text('Attach receipt'),
    ),
  );
}
