# SettleUp Flutter Frontend — Complete Code Explanation and Viva Guide

**Project name:** SettleUp

**Prepared for:** Hardik Bandhiya

**Project type:** Responsive Flutter frontend prototype

**Platforms included:** Android, Web, and Windows

**Main language:** Dart

**UI framework:** Flutter with Material 3

> One-line viva answer: **SettleUp is a responsive group-expense frontend that lets users view balances, manage groups, add and split expenses, and follow a simplified settlement plan with fewer payments.**

---

## 1. What problem does SettleUp solve?

When friends, roommates, travellers, or project teams spend money together, it becomes difficult to remember:

- who paid;
- how much each person owes;
- how much the current user should receive;
- which expenses belong to a group; and
- how everyone can settle with fewer payments.

SettleUp presents that information in a simple interface. Its main product idea is:

> **Add expenses now. Settle everything easily later.**

The current project implements the complete frontend experience. It uses sample data stored in memory, so it does not yet require a backend or database.

---

## 2. What is actually implemented?

The application currently includes:

- a responsive dashboard;
- mobile bottom navigation;
- a desktop navigation sidebar;
- total owed, owing, and overall balance cards;
- searchable group cards;
- group detail and expense filtering;
- an add-expense form with validation;
- payer selection;
- member selection using checkboxes;
- a live per-person calculation;
- an expandable “More options” area;
- a settlement plan;
- interactive “Mark as paid” buttons;
- settlement progress and completion feedback;
- activity history;
- profile preference switches;
- create-group and notification dialogs;
- reusable UI components;
- widget tests for mobile navigation and desktop responsiveness; and
- Android, Web, and Windows platform scaffolding.

### Important scope statement for the viva

This is a **frontend prototype with working in-memory interactions**. The following production features are not implemented yet:

- database persistence;
- user authentication;
- cloud synchronization;
- real payment processing;
- receipt upload storage;
- push notifications;
- editable custom/percentage/share split values;
- group-specific expense repositories; and
- a real minimum-cash-flow debt simplification algorithm.

Some displayed financial summary values and settlement examples are intentionally seeded or hardcoded to match the product wireframe. Be honest about this distinction in the viva.

---

## 3. Technology stack

| Technology | Purpose |
|---|---|
| Flutter | Builds one UI codebase for mobile, web, and desktop |
| Dart | Programming language used by Flutter |
| Material 3 | Modern widgets, navigation, forms, cards, and theming |
| `ChangeNotifier` | Holds application state and informs widgets about changes |
| `InheritedNotifier` | Makes `AppState` available throughout the widget tree |
| Flutter Test | Runs automated widget and responsive-layout tests |
| Gradle/Kotlin | Android host project |
| CMake/C++ | Windows host project |
| HTML/JSON | Web bootstrap page and progressive web app manifest |

There are no third-party state-management or routing packages. This keeps the project easy to understand for a viva.

---

## 4. How Flutter works in this project

Flutter builds the interface as a **widget tree**. A widget describes part of the UI. Widgets are immutable descriptions; Flutter rebuilds them when state changes.

The simplified application tree is:

```text
main()
└── SettleUpApp
    └── AppStateScope
        └── MaterialApp
            └── AppShell
                ├── HomeScreen
                ├── GroupsScreen
                ├── ActivityScreen
                ├── ProfileScreen
                └── pushed routes
                    ├── GroupDetailScreen
                    ├── AddExpenseScreen
                    └── SettlementScreen
```

### Data flow

```text
Seeded models
     ↓
AppState extends ChangeNotifier
     ↓
AppStateScope extends InheritedNotifier
     ↓
Screens call AppStateScope.of(context)
     ↓
User performs an action
     ↓
AppState changes a list/object and calls notifyListeners()
     ↓
Dependent widgets rebuild with the updated data
```

---

## 5. Essential Dart and Flutter syntax used in the project

This section explains even the simple language features that appear throughout the code.

### `import`

```dart
import 'package:flutter/material.dart';
```

An import makes code from another library available in the current file. `material.dart` provides Material widgets such as `Scaffold`, `Text`, `Card`, `Row`, and `FilledButton`.

Relative imports such as:

```dart
import '../core/app_state.dart';
```

load another file from this project.

### `class`

A class is a blueprint for creating objects.

```dart
class Member {
  const Member(this.name, this.initials, this.color);
}
```

`Member` describes the data every group member contains.

### `extends`

`extends` means one class inherits behavior from another.

```dart
class HomeScreen extends StatelessWidget
```

`HomeScreen` receives the behavior required to act as a Flutter widget.

### `StatelessWidget` versus `StatefulWidget`

- `StatelessWidget` is used when the widget has no private changing state.
- `StatefulWidget` is used when values can change while the screen is open.

Examples:

- `HomeScreen` is stateless because it reads shared state from `AppState`.
- `GroupsScreen` is stateful because `_query` changes as the user searches.
- `AddExpenseScreen` is stateful because form fields, selected members, and split mode change.

### `const`

`const` creates a compile-time constant object.

```dart
const SizedBox(height: 16)
```

Flutter can reuse constant widgets instead of constructing identical objects repeatedly. This improves clarity and can reduce rebuild work.

### `final`

`final` means a variable can be assigned only once.

```dart
final String name;
```

The referenced object can still be mutable. For example, a `final List` cannot be replaced, but items can still be added to that list.

### `late`

```dart
late List<bool> _selected;
```

`late` tells Dart that the value will be assigned after object construction but before it is read. The add-expense screen initializes `_selected` after inherited application data becomes available.

### Underscore `_`

Names beginning with `_` are private to their Dart library/file.

Examples:

- `_AppShellState`;
- `_index`;
- `_submit()`; and
- `_BalanceCard`.

This prevents implementation details from becoming part of the public API.

### `required`

```dart
const GroupCard({required this.group, required this.onTap});
```

The caller must provide both named arguments. Dart reports an error if either is missing.

### `super.key`

Flutter keys help preserve widget identity during rebuilds. `super.key` forwards the optional key to the parent widget constructor.

### `@override`

`@override` indicates that a child class is replacing a method supplied by its parent.

```dart
@override
Widget build(BuildContext context) { ... }
```

Every Flutter widget provides its UI through `build`.

### `BuildContext`

`BuildContext` identifies a widget’s location in the widget tree. It is used to access:

- inherited state;
- the current theme;
- screen size through `MediaQuery`;
- navigation through `Navigator`; and
- messages through `ScaffoldMessenger`.

### `setState`

```dart
setState(() => _query = value);
```

`setState` changes local state and asks Flutter to rebuild that stateful widget.

### `notifyListeners`

```dart
notifyListeners();
```

This is the shared-state equivalent of `setState`. It tells every widget listening to `AppState` that shared data changed.

### Arrow syntax `=>`

```dart
int get _count => _selected.where((selected) => selected).length;
```

`=>` is a short form for a function that returns one expression.

### Null safety

Dart uses null safety.

- `String` cannot be null.
- `String?` may be null.
- `value ?? fallback` uses `fallback` when `value` is null.
- `scope!` tells Dart that the programmer guarantees `scope` is not null.

Example:

```dart
double.tryParse(text) ?? 0
```

If parsing fails, the value becomes `0`.

### Ternary operator

```dart
selected ? AppColors.primarySoft : AppColors.canvas
```

This is a compact `if/else` expression.

### Spread operator `...`

```dart
['You', ...members.skip(1).map((member) => member.name)]
```

The spread operator inserts all elements of one iterable into another collection.

### Collection `if` and collection `for`

```dart
if (subtitle != null) Text(subtitle!)
```

and:

```dart
for (var i = 0; i < items.length; i++) ListTile(...)
```

Flutter uses these features to conditionally create widgets inside a list.

### Generics `<T>`

```dart
List<Member>
DropdownButtonFormField<String>
MaterialPageRoute<void>
```

Generics specify what kind of value a collection, form control, or route handles.

### Callback

```dart
final VoidCallback onTap;
```

A callback is a function passed to another widget. The child widget calls it when an event occurs.

### `async`, `await`, and `Future`

```dart
Future<void> showCreateGroupDialog(BuildContext context) async {
  await showDialog<void>(...);
}
```

A `Future` represents a result that completes later. `await` pauses this function until the dialog closes without blocking the whole UI.

### Lifecycle methods

- `createState()` creates the mutable state object for a `StatefulWidget`.
- `didChangeDependencies()` runs when inherited dependencies become available or change.
- `dispose()` releases resources such as text controllers.
- `build()` returns the current widget tree.

---

## 6. Project directory structure

```text
Project7th/
├── lib/
│   ├── main.dart
│   ├── app.dart
│   ├── core/
│   │   ├── models.dart
│   │   ├── app_state.dart
│   │   └── theme.dart
│   ├── widgets/
│   │   ├── common.dart
│   │   └── dialogs.dart
│   └── screens/
│       ├── app_shell.dart
│       ├── home_screen.dart
│       ├── groups_screen.dart
│       ├── group_detail_screen.dart
│       ├── add_expense_screen.dart
│       ├── settlement_screen.dart
│       ├── activity_screen.dart
│       └── profile_screen.dart
├── test/widget_test.dart
├── tool/serve_web.dart
├── android/
├── web/
├── windows/
├── pubspec.yaml
├── pubspec.lock
├── analysis_options.yaml
└── README.md
```

### Folder responsibilities

- `core/` contains data, shared state, and design tokens.
- `widgets/` contains reusable UI building blocks.
- `screens/` contains complete pages and navigation.
- `test/` contains automated Flutter tests.
- `tool/` contains a small development utility.
- `android/`, `web/`, and `windows/` contain platform host code generated by Flutter.

---

## 7. Application startup: `lib/main.dart`

```dart
void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const SettleUpApp());
}
```

Line-by-line meaning:

1. `main()` is the Dart program’s entry point.
2. `WidgetsFlutterBinding.ensureInitialized()` connects the Flutter framework to the platform engine before the app starts. It is especially useful before platform services or plugins are used.
3. `runApp(...)` places the supplied widget at the root of the screen.
4. `const SettleUpApp()` creates the root widget as a constant because its constructor arguments do not change.

Viva answer: **Execution begins in `main.dart`, which initializes Flutter and runs `SettleUpApp`.**

---

## 8. Root application: `lib/app.dart`

### Why is `SettleUpApp` stateful?

The root owns one long-lived `AppState` instance:

```dart
final AppState _state = AppState.seeded();
```

If this instance were created inside `build()`, every rebuild could reset the application data. Keeping it in the state object preserves data while the app runs.

### `dispose()`

```dart
void dispose() {
  _state.dispose();
  super.dispose();
}
```

The `ChangeNotifier` is disposed when the root widget is removed. `super.dispose()` allows Flutter’s parent lifecycle logic to finish.

### `AppStateScope`

The entire `MaterialApp` is wrapped in `AppStateScope`, so every descendant can access the same state object.

### `MaterialApp`

```dart
MaterialApp(
  title: 'SettleUp',
  debugShowCheckedModeBanner: false,
  theme: AppTheme.light,
  home: const AppShell(),
)
```

- `title` identifies the application.
- `debugShowCheckedModeBanner: false` removes the red debug ribbon.
- `theme` applies the shared design system.
- `home` selects the first visible screen.

---

## 9. Data models: `lib/core/models.dart`

Models describe the shape of application data.

### `BalanceKind`

```dart
enum BalanceKind { owed, owing, settled }
```

An enum restricts the balance state to three valid choices:

- `owed`: other people owe the user;
- `owing`: the user owes money; and
- `settled`: no balance remains.

Using an enum is safer than comparing arbitrary strings.

### `Member`

Fields:

- `name`: full display name;
- `initials`: letters shown inside the avatar; and
- `color`: avatar background color.

The constructor is `const` because members can be immutable compile-time objects.

### `GroupInfo`

Fields:

- `name`: group title;
- `emoji`: visual group icon;
- `members`: list of group members;
- `balance`: current user’s group balance;
- `kind`: whether that balance is owed, owing, or settled; and
- `totalExpenses`: total spending displayed for the group.

`balance`, `kind`, and `totalExpenses` are not `final` because the prototype may update them in memory.

### `Expense`

Fields:

- `title`;
- `amount`;
- `paidBy`;
- `yourShare`;
- `icon`;
- `date`; and
- `isYours`, which supports the “You” and “Others” filters.

`isYours` defaults to `false`, so callers only specify it when the current user paid.

### `ActivityItem`

This model provides the actor, action, details, time, icon, and color required for an activity row.

Example display:

```text
Rahul added
Dinner • ₹1,200        12 min ago
```

### `SettlementPayment`

Fields:

- `from`: person sending money;
- `to`: person receiving money;
- `amount`; and
- `isPaid`, initially `false`.

`isPaid` is mutable so the settlement screen can toggle progress.

### `money()` formatter

```dart
String money(num value, {bool decimals = false})
```

Steps performed by this function:

1. `value.abs()` removes a negative sign because the UI displays owing/owed direction separately.
2. `toStringAsFixed(...)` creates either zero or two decimal places.
3. `split('.')` separates the whole and decimal sections.
4. `StringBuffer` builds the output efficiently.
5. The loop inserts a comma before every group of three remaining digits.
6. Decimal digits are reattached when present.
7. The rupee symbol is added.

Examples:

```text
money(2400)                  → ₹2,400
money(480.5, decimals: true) → ₹480.50
```

Current limitation: it uses international three-digit grouping, so `100000` becomes `₹100,000`, not Indian lakh formatting `₹1,00,000`.

---

## 10. Shared state: `lib/core/app_state.dart`

### Why `ChangeNotifier`?

```dart
class AppState extends ChangeNotifier
```

`ChangeNotifier` is a lightweight Flutter class for observable state. It is suitable here because the prototype has a small amount of shared data and does not need a larger state-management package.

### Private constructor

```dart
AppState._({...});
```

The underscore makes this constructor private. Callers create state using the clearly named factory `AppState.seeded()`.

### Factory constructor

```dart
factory AppState.seeded()
```

The factory prepares realistic sample members, groups, expenses, activities, and settlement payments, then returns an initialized `AppState`.

Seeded members are Hardik, Rahul, Priya, Karan, and Neha. The seeded groups are Goa Trip, Flat Expenses, Project Team, and Sunday Football.

### List fields

```dart
final List<GroupInfo> groups;
final List<Expense> expenses;
final List<ActivityItem> activities;
final List<SettlementPayment> payments;
```

All screens read the same lists. The list references are final, but list contents can change.

### Summary getters

```dart
double get overallBalance => 1250;
double get totalOwed => 2000;
double get totalOwing => 750;
```

These values are hardcoded to match the approved dashboard design. They are not recalculated after a new expense. A production version should derive them from member and expense balances.

### `completedPayments`

```dart
payments.where((payment) => payment.isPaid).length
```

`where` keeps paid payments, and `length` counts them. This getter updates the settlement progress display.

### `addExpense()`

The method performs the following actions:

1. calculates an equal share using `amount / participantCount`;
2. inserts the new expense at index `0`, so newest appears first;
3. increases the first group’s `totalExpenses`;
4. inserts a matching activity at the beginning of the activity list; and
5. calls `notifyListeners()` so screens rebuild.

Important current behavior: every new expense is assigned to the first seeded group, Goa Trip. A production method should accept a `groupId`.

### `addGroup()`

This inserts a new settled group at the beginning of the list. It initially contains only the current user and has zero expenses.

### `togglePayment()`

```dart
payment.isPaid = !payment.isPaid;
```

The `!` operator reverses a boolean. Unpaid becomes paid, and paid becomes unpaid. The following `notifyListeners()` updates cards and the progress bar.

### `AppStateScope`

```dart
class AppStateScope extends InheritedNotifier<AppState>
```

This class exposes `AppState` to descendant widgets.

`AppStateScope.of(context)`:

1. searches upward in the widget tree;
2. obtains the closest `AppStateScope`;
3. asserts that the scope exists during development; and
4. returns its notifier.

Because `dependOnInheritedWidgetOfExactType` is used, the calling widget becomes dependent on the notifier and rebuilds after `notifyListeners()`.

---

## 11. Design system: `lib/core/theme.dart`

### `AppColors`

`abstract final class` prevents the class from being instantiated or extended. It is used only as a namespace for constants.

Important colors:

| Constant | Meaning |
|---|---|
| `primary` | Main indigo action color |
| `primaryDark` | Dark side of balance gradients |
| `primarySoft` | Light indigo backgrounds |
| `canvas` | Application background |
| `ink` | Main text color |
| `muted` | Secondary text |
| `border` | Subtle card/input borders |
| `positive` | Money receivable or completed |
| `negative` | Money owed or warnings |

Colors use hexadecimal ARGB values. For example, `0xFF4255D4` contains full opacity (`FF`) followed by red, green, and blue values.

### `ColorScheme.fromSeed`

Flutter generates a coordinated Material color scheme from the primary color.

### `ThemeData`

The theme configures:

- Material 3 through `useMaterial3: true`;
- the app background;
- Segoe UI as the preferred font;
- heading, title, body, and label typography;
- white cards with rounded corners and borders;
- filled input fields;
- focused and error borders;
- filled and outlined button sizing;
- navigation bar colors;
- divider colors; and
- floating rounded snackbars.

Central theming prevents repeated styling and gives the application a consistent visual identity.

### `withValues(alpha: ...)`

This creates a copy of a color with a different transparency. It is used for soft shadows and tinted backgrounds.

---

## 12. Reusable widgets: `lib/widgets/common.dart`

### `ResponsiveBody`

This is the main page wrapper.

It performs six jobs:

1. reads screen width using `MediaQuery`;
2. selects horizontal padding of 18, 28, or 40 pixels;
3. avoids operating-system safe areas;
4. makes content vertically scrollable;
5. adds bottom inset padding; and
6. limits content width with `ConstrainedBox`.

Default maximum width is `1160`, while narrow content pages override it.

### `PageHeading`

Displays a required title, optional subtitle, and optional trailing control. `Expanded` gives text the remaining width.

### `SectionHeader`

Displays a section title and optional text action. `VoidCallback?` means the callback itself may be null. A null `onPressed` produces a disabled button.

Current note: Home passes “View all” text without an `onAction`, so that particular button is visually present but disabled.

### `AppAvatar`

Creates a circular avatar from a `Member` model. Diameter is `radius * 2`, and font size scales with radius.

### `AvatarStack`

Shows overlapping member avatars using `Stack` and `Positioned`.

- It displays at most `max` members.
- `take(max)` selects visible members.
- Each next avatar begins 23 pixels later.
- If more members exist, a `+N` bubble is shown.

### `IconBubble`

A reusable rounded square containing an icon. It supports optional foreground color, background color, and size.

### `GroupCard`

This component receives a `GroupInfo` and an `onTap` callback.

A Dart switch expression selects:

- green and “You are owed” for `owed`;
- red and “You owe” for `owing`; or
- muted and “Settled up” for `settled`.

`InkWell` supplies touch feedback and makes the entire card tappable.

### `EmptyState`

Provides a friendly icon, title, and explanation when a list has no results.

### `showMessage()`

This helper hides the current snackbar and shows a new one. The cascade operator `..` performs both operations on the same `ScaffoldMessengerState` object.

---

## 13. Dialogs: `lib/widgets/dialogs.dart`

### `showCreateGroupDialog()`

Important parts:

- `TextEditingController` reads the entered group name.
- default emoji is `🎒`;
- `showDialog<void>` opens a modal dialog;
- `StatefulBuilder` gives the dialog small local state without creating a separate stateful class;
- `Wrap` moves emoji choices to another line if required;
- `.map(...).toList()` converts emoji strings into widgets;
- the chosen emoji receives a colored border;
- `.trim()` removes leading/trailing spaces;
- an empty name causes an early `return`;
- `addGroup()` updates shared state;
- `Navigator.pop()` closes the dialog; and
- the controller is disposed after the dialog finishes.

### `showNotifications()`

`showModalBottomSheet` opens a bottom panel with a drag handle, maximum width, safe-area padding, and two sample notification rows.

This notification data is currently static UI content rather than data from `AppState`.

---

## 14. Main navigation: `lib/screens/app_shell.dart`

### `_index`

`_index` stores the currently selected content page:

```text
0 = Home
1 = Groups
2 = Activity
3 = Profile
```

The Add action is not stored as a page index because it opens a new route.

### `_openAddExpense()`

`Navigator.push` places `AddExpenseScreen` on top of the current route. The back button pops it.

### `_select()` index conversion

Mobile navigation visually has five destinations:

```text
0 Home, 1 Groups, 2 Add, 3 Activity, 4 Profile
```

But the `pages` list has only four entries because Add is an action. Therefore:

- index `2` opens the form and returns;
- values after `2` are reduced by one before storing.

The reverse conversion is used by `selectedIndex`:

```dart
selectedIndex: _index < 2 ? _index : _index + 1
```

This is a useful viva question because it demonstrates deliberate navigation mapping.

### Responsive navigation breakpoint

```dart
final wide = width >= 900;
```

- At 900 pixels or wider, the app uses a 250-pixel desktop sidebar.
- Below 900 pixels, it uses `NavigationBar` at the bottom.

### Why `IndexedStack`?

`IndexedStack` displays one child but keeps all children alive. This helps preserve screen state such as search text or switches while changing tabs.

### Private navigation widgets

- `_LogoMark` renders the app icon.
- `_AddNavIcon` creates the highlighted circular mobile Add button.
- `_RailItem` renders one desktop navigation row and changes color when selected.

`FittedBox` around the desktop title prevents overflow when the system uses a wider fallback font.

---

## 15. Dashboard: `lib/screens/home_screen.dart`

`HomeScreen` is stateless but reactive because it calls:

```dart
final state = AppStateScope.of(context);
```

### Header behavior

- Mobile shows the SettleUp logo and title in the header.
- Desktop already has branding in the sidebar, so it shows the greeting directly.
- A notification icon opens the bottom sheet.
- The small red `Positioned` circle acts as an unread indicator.
- The `HK` avatar represents the current user.

### First responsive section

`LayoutBuilder` checks its available content width:

- below 760 pixels: balance and actions are stacked in a `Column`;
- at least 760 pixels: they appear in a 5:3 `Row`.

`LayoutBuilder` uses local constraints, whereas `MediaQuery` gives the full screen size.

### `_BalanceCard`

This card uses:

- an indigo gradient;
- rounded corners;
- a soft shadow;
- a large overall amount;
- a descriptive sentence; and
- three `_BalanceMetric` widgets.

The balance values come from `AppState`. The number of active groups uses `state.groups.length`, so creating a group changes that value.

### `_BalanceMetric`

Each metric uses `Expanded`, so three metrics divide the row equally. `Flexible` and `TextOverflow.ellipsis` protect long labels from overflow.

### `_QuickActions`

Callbacks keep this widget reusable and separate presentation from navigation:

- Add expense pushes `AddExpenseScreen`;
- Create group opens the dialog; and
- Settle up pushes `SettlementScreen`.

### Second responsive section

- below 860 pixels: group preview and activity are vertical;
- at least 860 pixels: they use a 5:4 horizontal layout.

### `_GroupsPreview`

`take(3)` limits the dashboard preview to three groups. The spread operator inserts the generated cards into the widget list. Tapping a card passes that group to `GroupDetailScreen`.

### `_ActivityPreview`

It shows up to four activity items. Each row takes icon, color, actor, action, detail, and time from the model.

---

## 16. Groups screen: `lib/screens/groups_screen.dart`

This screen is stateful because it stores:

```dart
String _query = '';
```

### Search logic

```dart
group.name.toLowerCase().contains(_query.toLowerCase())
```

Both values are converted to lowercase, making search case-insensitive.

### Create-group button

- At least 600 pixels wide: full text button.
- Below 600 pixels: compact icon button.

### Empty search result

If the filtered list is empty, an `EmptyState` explains that no group was found.

### Responsive grid

- At least 900 pixels of content width: two columns.
- Otherwise: one column.

For two columns, each card width is calculated as:

```text
(available width − 14 pixel gap) ÷ 2
```

`Wrap` automatically moves cards to the next line.

---

## 17. Group details: `lib/screens/group_detail_screen.dart`

The constructor requires a `GroupInfo`, allowing the selected group name, emoji, members, total, and balance to be displayed.

### `_filter`

```text
0 = All
1 = You
2 = Others
```

Expense filtering uses `Expense.isYours`.

### App bar

- title combines group name and emoji;
- the back arrow is automatically supplied by Flutter because the route was pushed;
- the popup menu contains member and settings actions; and
- prototype actions currently show snackbars.

### Member row

`AvatarStack` displays member avatars, while the adjacent text displays the member count.

### Summary/simplification breakpoint

- below 780 pixels: cards stack;
- at least 780 pixels: cards appear side-by-side.

### `_SummaryCard`

`positive` is true unless the group kind is `owing`. It selects:

- plus sign and green for receivable/settled; or
- minus sign and red for owing.

### `_SimplifyCard`

This explains the product’s main value: reducing seven repayments to three. The button opens `SettlementScreen`.

### Expense filters

`SegmentedButton<int>` requires a set for `selected`, so the code uses `{_filter}`. `selection.first` reads the chosen value.

### Expense list

The list uses collection `for` and conditionally inserts dividers between items. `_ExpenseRow` shows category icon, title, amount, payer, current user’s share, and date.

`Wrap` is used in the subtitle so metadata can move onto another line on small screens.

### Floating action button

`FloatingActionButton.extended` provides both icon and label and opens the expense form.

Current limitation: the expense list comes from the single global `state.expenses` list, so every group detail page shows the same seeded expenses. A production model should store a group ID in each expense.

---

## 18. Add expense: `lib/screens/add_expense_screen.dart`

This is the most form-heavy screen.

### `SplitMode`

```dart
enum SplitMode { equally, custom, percentage, shares }
```

The enum makes the selected split method type-safe.

### Form state fields

| Field | Purpose |
|---|---|
| `_formKey` | Accesses and validates the `FormState` |
| `_nameController` | Reads expense name text |
| `_amountController` | Reads amount text |
| `_paidBy` | Stores selected payer |
| `_mode` | Stores selected split type |
| `_moreOptions` | Tracks expansion state |
| `_selected` | One boolean for each member |
| `_selectedOrNull` | Preserves changed selection across dependency updates |

### Why `didChangeDependencies()`?

Member data comes from `AppStateScope`, an inherited dependency. At this lifecycle stage, `context` can safely read it.

`List.filled(memberCount, true)` selects every member by default, which matches the simplest common action.

### Controller disposal

Text controllers hold resources and listeners. `dispose()` releases them when the screen closes, preventing memory leaks.

### Computed getters

`_amount`:

1. removes commas;
2. tries to parse a double; and
3. falls back to zero.

`_count` filters the boolean list to selected values and counts them.

### `_toggleMember()`

The first condition prevents the user from deselecting the final remaining participant. This avoids division by zero and an expense split between nobody.

`setState` updates the checkbox UI and live calculation.

### `_submit()`

1. validates every form field;
2. stops if any validator fails;
3. passes cleaned data to `AppState.addExpense()`;
4. closes the route; and
5. displays success feedback.

### Name field validation

The name must contain non-whitespace text. `trim()` ensures a value containing only spaces is rejected.

### Amount field

- numerical keyboard is requested;
- decimal input is allowed;
- `FilteringTextInputFormatter` allows digits, commas, and decimal points;
- `onChanged` rebuilds the live amount and button label;
- custom decoration makes the amount visually prominent; and
- the validator requires a value greater than zero.

### Paid-by dropdown

The list begins with “You”, followed by all other member names. `skip(1)` avoids showing Hardik twice.

### Member checkboxes

Every checkbox reads `_selected[i]`. The current user’s first row is labelled “Hardik (you)”. Dividers are inserted between members but not after the final member.

### Split method selector

The selector is horizontally scrollable to avoid overflow on small devices.

Current limitation: selecting Custom, Percentage, or Shares changes the selected chip and displays feedback, but the calculation still uses equal division. These modes are frontend placeholders.

### Live calculation

```dart
final perPerson = _count == 0 ? 0 : _amount / _count;
```

The zero check protects the division. Decimal places are displayed when the result is not a whole number.

Example:

```text
Amount = ₹2,400
Selected members = 5
Per person = 2400 / 5 = ₹480
```

### More options

`ExpansionTile` hides secondary fields until requested. It contains date, notes, and a receipt button. These controls are presentational in the prototype.

### Fixed bottom action

`bottomNavigationBar` keeps the main button reachable with one hand. The explicit height of `76` is important: without a height constraint, a centered child could expand and cover the form on web.

The button label changes from “Add expense” to, for example, “Add ₹2,400 expense”.

---

## 19. Settlement plan: `lib/screens/settlement_screen.dart`

### Screen-level values

```dart
final completed = state.completedPayments;
final total = state.payments.length;
```

These drive the progress message and bar.

### `_showCalculation()`

This method opens an informational bottom sheet explaining debt simplification:

```text
A owes B
B owes C
```

may become:

```text
A pays C directly
```

The explanation increases transparency without exposing unnecessary accounting complexity.

### `_OptimisationCard`

The card displays:

- ₹8,650 total group spending;
- seven payments before optimization;
- three payments after optimization; and
- four unnecessary transactions removed.

At widths below 560 pixels, the content stacks. At larger widths, it uses a row.

Important limitation: these optimization numbers are hardcoded presentation data. The frontend does not run an optimization algorithm.

### `_PaymentsList`

The spread operator turns every `SettlementPayment` into a `_PaymentCard`. The callback calls `state.togglePayment(payment)`.

### `_PaymentCard`

The card clearly shows:

```text
sender avatar → receiver avatar
amount          Mark as paid
```

`AnimatedContainer` smoothly changes border and background over 250 milliseconds when status changes.

When unpaid, it shows a filled button. When paid, it shows a green check and “Paid”. Tapping again reverses the state.

### `_ExplanationAndProgress`

`done` becomes true when completed payments equal total payments.

Before completion it displays:

- “Settlement progress”;
- `X of Y payments completed`; and
- a `LinearProgressIndicator` using `completed / total`.

After completion it displays:

```text
🎉 Everyone is settled up!
```

The `total == 0 ? 0 : ...` condition prevents division by zero.

---

## 20. Activity screen: `lib/screens/activity_screen.dart`

This stateless screen reads `AppState.activities` and displays every item.

`ResponsiveBody(maxWidth: 820)` keeps long desktop lines comfortable to read.

The collection `for` loop creates each `ListTile` and inserts a divider except after the final item.

When `addExpense()` inserts a new activity and calls `notifyListeners()`, this screen rebuilds and displays it first.

---

## 21. Profile screen: `lib/screens/profile_screen.dart`

The screen is stateful because these booleans change:

- `_expenseAlerts`;
- `_paymentReminders`; and
- `_biometrics`.

`SwitchListTile` combines a switch with title, subtitle, and icon. Each `onChanged` calls `setState`.

Currency, help, and edit actions currently demonstrate immediate feedback with snackbars.

Current limitation: preference values exist only in local widget state. Switching tabs preserves them because `IndexedStack` keeps the screen alive, but restarting the app resets them.

---

## 22. Responsive design summary

| Breakpoint | Behavior |
|---|---|
| `< 600` | Compact group-create icon and 18px page padding |
| `600–999` | 28px page padding |
| `≥ 1000` | 40px page padding |
| `< 760` | Dashboard balance/actions stack |
| `≥ 760` | Dashboard balance/actions use a row |
| `< 780` | Group summary cards stack |
| `< 860` | Dashboard lower section and settlement content stack |
| `≥ 860` | Those sections use multiple columns |
| `< 900 screen` | Mobile bottom navigation |
| `≥ 900 screen` | Desktop sidebar navigation |
| `< 560 local` | Settlement optimization card stacks |

Other responsive techniques include:

- `Expanded` for proportional space;
- `Flexible` for text protection;
- `Wrap` for content that may move to another line;
- horizontal scrolling for split modes;
- `ConstrainedBox` for readable maximum widths;
- `SafeArea` for notches and system navigation; and
- `SingleChildScrollView` for shorter screens.

---

## 23. Navigation flow

### Main tabs

```text
Home ↔ Groups ↔ Activity ↔ Profile
```

### Expense flow

```text
Home or Group Details
        ↓ Navigator.push
Add Expense
        ↓ validate and AppState.addExpense
Navigator.pop
        ↓ notifyListeners
Updated expense/activity UI
```

### Settlement flow

```text
Home “Settle up” or Group “View settlement plan”
        ↓
Settlement Screen
        ↓
Mark a payment as paid
        ↓
togglePayment + notifyListeners
        ↓
Card and progress bar update
        ↓
All complete → celebration message
```

---

## 24. Automated tests: `test/widget_test.dart`

### Test 1: dashboard and navigation render

This test:

1. pumps `SettleUpApp` into a test environment;
2. waits for animations to finish; and
3. checks that important dashboard text exists.

`findsOneWidget` expects exactly one match. `findsWidgets` expects one or more.

### Test 2: add-expense screen opens

This test taps the first “Add expense” text, waits for navigation, and verifies:

- the Goa Trip label exists;
- the name-field hint exists;
- the fixed action label is positioned near the bottom; and
- Flutter reported no exception.

The vertical-position assertion is a regression test for the earlier issue where an unconstrained bottom action area covered the form.

### Test 3: desktop layout

The test changes the simulated view to 1280 × 720 with a device pixel ratio of 1. It registers cleanup using `addTearDown`, pumps the app, and checks that desktop content renders without exceptions.

### Important testing methods

- `pumpWidget`: builds the widget tree;
- `pumpAndSettle`: processes frames until animations finish;
- `tester.tap`: simulates user input;
- `find.text`: locates text widgets;
- `expect`: compares actual and expected results; and
- `tester.takeException`: checks for layout/runtime errors.

---

## 25. Local web server: `tool/serve_web.dart`

This optional utility serves a compiled Flutter web build without an external package.

### Flow

1. imports Dart’s `dart:io` library;
2. selects `build/web` or a command-line path;
3. binds an HTTP server to `127.0.0.1:4173`;
4. listens asynchronously for requests;
5. maps `/` to `/index.html`;
6. falls back to `index.html` for unknown routes, supporting a single-page app;
7. selects the correct MIME type for common web files; and
8. streams the file into the HTTP response.

The switch expression returns a `ContentType` based on file extension.

Run it after building web:

```sh
flutter build web
dart run tool/serve_web.dart
```

---

## 26. Configuration files

### `pubspec.yaml`

This is the Flutter project manifest.

Important entries:

- `name: settle_up`: Dart package name;
- `description`: package description;
- `publish_to: 'none'`: prevents accidental publication to pub.dev;
- `version: 1.0.0+1`: app version and build number;
- `sdk: ^3.9.2`: compatible Dart SDK range;
- `flutter`: Flutter SDK dependency;
- `cupertino_icons`: iOS-style icon package;
- `flutter_test`: test SDK;
- `flutter_lints`: recommended code-quality rules; and
- `uses-material-design: true`: includes Material icon fonts.

### `pubspec.lock`

This file records exact resolved dependency versions. It makes builds reproducible across computers.

### `analysis_options.yaml`

This enables `flutter_lints`, allowing `flutter analyze` to report style problems and potential mistakes.

### `.gitignore`

This prevents generated caches, build outputs, IDE files, and local settings from being committed.

### `.metadata`

Flutter uses this generated file to track project type, migration information, and framework revision details.

---

## 27. Platform-specific code

Most platform files were generated by `flutter create`. The business logic remains in `lib/`.

### Android

`MainActivity.kt` contains:

```kotlin
class MainActivity : FlutterActivity()
```

`FlutterActivity` creates an Android activity and hosts the Flutter engine/UI.

`AndroidManifest.xml` defines:

- application name and icon;
- `MainActivity` as the launcher;
- single-top launch behavior;
- configuration changes handled without recreating Flutter unnecessarily;
- hardware acceleration;
- keyboard resize behavior; and
- Flutter embedding version 2.

Gradle files control Android compilation, plugins, SDK values, application ID, and build tasks. Resource folders contain launcher icons and launch-screen styles for normal and dark mode.

### Web

`web/index.html` is the browser entry page.

- `<base>` supports deployment paths.
- meta tags define encoding and mobile behavior.
- favicon and manifest links provide browser identity.
- `flutter_bootstrap.js` loads the compiled Flutter app.

`web/manifest.json` describes the progressive web application, including name, start URL, standalone display, orientation, theme colors, and icon sizes.

### Windows

`windows/runner/main.cpp` is the native Windows entry point.

It:

1. initializes console behavior for development;
2. initializes COM for Windows libraries/plugins;
3. creates a Flutter Dart project;
4. passes command-line arguments;
5. creates a 1280 × 720 native window;
6. runs the Windows message loop; and
7. cleans up COM before exiting.

The remaining Windows runner files manage window creation, resizing, events, icons, resources, plugin registration, and CMake compilation.

Viva answer: **Flutter embeds the same Dart UI inside a native host on each platform. Kotlin hosts Android, HTML/JavaScript hosts Web, and C++ hosts Windows.**

---

## 28. State behavior demonstrations

### Adding an expense

Suppose the user enters Dinner for ₹2,400 and selects five members.

```text
share = 2400 / 5 = 480
```

The code then:

- inserts `Expense(title: Dinner, amount: 2400, yourShare: 480, ...)`;
- increases Goa Trip’s total spending by ₹2,400;
- inserts a “Just now” activity;
- calls `notifyListeners()`; and
- closes the form.

### Creating a group

If the user creates “College Trip” with `✈️`, the code inserts a group containing the current user, zero balance, zero spending, and `BalanceKind.settled`.

### Completing settlements

With three payments:

```text
completed / total
0 / 3 = 0.00
1 / 3 = 0.33
2 / 3 = 0.67
3 / 3 = 1.00
```

The progress bar fills accordingly. At 3/3, the celebration message appears.

---

## 29. Design and UX decisions

### Why indigo, green, and red?

- Indigo indicates primary actions and trust.
- Green indicates money receivable and successful completion.
- Red indicates money the user owes.

### Why rounded cards?

Rounded cards group related information and create a friendly fintech appearance without complex decoration.

### Why equal split by default?

Equal split is the most common and fastest action. The user can enter a normal expense in fewer taps.

### Why bottom navigation on mobile?

It keeps primary destinations reachable with one hand.

### Why a sidebar on desktop?

Large screens have enough horizontal space, and a sidebar keeps destinations visible while giving content more vertical room.

### Why hide optional fields?

Date, notes, and receipts are secondary. Keeping them in an expansion panel prevents the primary form from feeling complicated.

### Accessibility considerations

- touch targets are generally at least about 44–52 pixels;
- financial status uses text as well as color;
- typography has strong contrast;
- layouts scroll on short screens;
- labels accompany icons;
- large amounts have clear hierarchy; and
- content respects safe areas.

---

## 30. Current limitations and how to improve them

| Current prototype limitation | Production improvement |
|---|---|
| Seeded in-memory data | Add Firebase, Supabase, REST API, or local database |
| Data resets on restart | Persist and reload user/group data |
| Hardcoded overall totals | Calculate totals from per-member balances |
| Expenses not linked to group IDs | Add IDs and repository queries |
| Settlement examples are seeded | Implement minimum-cash-flow algorithm |
| Alternate split modes are visual | Add editable amounts, percentages, and shares |
| Static notification sheet | Connect real activity/notification data |
| No authentication | Add sign-in and secure sessions |
| No receipt storage | Add picker permission, upload, and URL storage |
| No payment gateway | Integrate UPI/payment deep links where appropriate |
| No localization | Use Flutter localization and locale-aware currency |
| Western comma grouping | Use Indian `NumberFormat` such as lakh/crore grouping |
| Local profile switches | Save preferences in persistent storage |

---

## 31. How a real debt simplification algorithm would work

The current screen demonstrates the result but does not compute it. A production algorithm could:

1. calculate every member’s net balance:

```text
net balance = total paid − actual share
```

2. put positive balances into a creditor list;
3. put negative balances into a debtor list;
4. match the largest debtor with the largest creditor;
5. transfer the minimum of the debt and credit;
6. update both balances; and
7. repeat until all balances are zero.

Example:

```text
A owes B ₹500
B owes C ₹500
```

Net balances are:

```text
A = -₹500
B = ₹0
C = +₹500
```

Therefore the simplified payment is:

```text
A → C ₹500
```

This removes B as an unnecessary intermediate transaction.

Complexity for a straightforward greedy implementation is usually dominated by repeatedly selecting debtors and creditors. Priority queues can improve selection efficiency.

---

## 32. Commands you should know

Install dependencies:

```sh
flutter pub get
```

Run on the selected device:

```sh
flutter run
```

Run in Chrome:

```sh
flutter run -d chrome
```

List devices:

```sh
flutter devices
```

Analyze code:

```sh
flutter analyze
```

Run tests:

```sh
flutter test
```

Format Dart files:

```sh
dart format lib test tool
```

Build web release:

```sh
flutter build web --release
```

Build Android APK:

```sh
flutter build apk --release
```

Build Windows release:

```sh
flutter build windows --release
```

---

## 33. Suggested viva demonstration sequence

Use this order so the examiner understands the project quickly:

1. **Start on Home.** Explain overall balance, owe/owed colors, groups, and recent activity.
2. **Resize or show desktop.** Explain the 900-pixel navigation breakpoint.
3. **Open Groups.** Search for “Goa” and explain local state plus case-insensitive filtering.
4. **Open Goa Trip.** Explain passed model data, filters, summary, and reusable group card.
5. **Open Add Expense.** Enter Dinner and ₹2,400. Deselect/reselect a member and explain the live calculation.
6. **Submit.** Show the new expense/activity and explain `notifyListeners()`.
7. **Open Settlement Plan.** Mark payments as paid and show the animated progress state.
8. **Open calculation.** Explain the A → B → C simplification concept.
9. **Open Profile.** Toggle a preference and explain `setState` versus shared `ChangeNotifier` state.
10. **Show tests.** Explain that mobile navigation and desktop layout are covered.

---

## 34. Most likely viva questions and answers

### 1. What is Flutter?

Flutter is Google’s cross-platform UI framework. It uses Dart and renders its own widgets, allowing one codebase to target Android, Web, Windows, and other platforms.

### 2. Why did you choose Flutter?

The project requires a consistent responsive interface on multiple screen sizes. Flutter provides one codebase, fast UI development, hot reload, strong widget composition, and built-in Material components.

### 3. What is the difference between `StatelessWidget` and `StatefulWidget`?

A stateless widget has no private mutable state. A stateful widget owns a separate `State` object and rebuilds through `setState` when local values change.

### 4. Where does execution start?

In `main()` inside `lib/main.dart`. It initializes Flutter and calls `runApp(const SettleUpApp())`.

### 5. How is state managed?

Shared state uses `AppState`, which extends `ChangeNotifier`, and `AppStateScope`, which extends `InheritedNotifier`. Local screen-only values use `setState`.

### 6. Why not use Provider, Riverpod, or Bloc?

This prototype has small, understandable state requirements. Native Flutter classes avoid extra dependencies. A larger production app could adopt Riverpod or Bloc for repositories, asynchronous state, and testing boundaries.

### 7. How do widgets receive shared state?

They call `AppStateScope.of(context)`, which finds the inherited notifier above them in the widget tree.

### 8. What does `notifyListeners()` do?

It tells dependent widgets that shared data changed, causing them to rebuild with the latest values.

### 9. What does `setState()` do?

It updates local mutable state and schedules a rebuild of that particular stateful widget.

### 10. Why use models?

Models give data a clear structure and type safety. UI components can receive a `GroupInfo`, `Expense`, or `SettlementPayment` instead of loosely related values.

### 11. What is `BuildContext`?

It represents a widget’s position in the tree and provides access to inherited state, theme, navigation, media size, and scaffold services.

### 12. What is the purpose of `const`?

It creates immutable compile-time objects that Flutter can reuse, reducing unnecessary object creation and clearly marking values that never change.

### 13. Why dispose text controllers?

Controllers can hold listeners and resources. Disposing them prevents memory leaks when the screen is removed.

### 14. How is form validation performed?

The fields are inside a `Form` with a `GlobalKey<FormState>`. `_formKey.currentState!.validate()` runs each `TextFormField` validator before submission.

### 15. How do you prevent division by zero?

The UI prevents removing the final participant, and the display calculation also checks `_count == 0` before division.

### 16. How is search implemented?

The group list is filtered with `where`, `contains`, and lowercase conversion. `setState` runs after each text change.

### 17. How is responsiveness implemented?

The project uses `MediaQuery`, `LayoutBuilder`, breakpoints, `Expanded`, `Flexible`, `Wrap`, `ConstrainedBox`, safe areas, and scroll views.

### 18. Why use `LayoutBuilder`?

It exposes the space provided by the parent. This is more precise for a content section than using only total screen width.

### 19. Why use `IndexedStack`?

It switches tabs while keeping non-visible pages alive, which preserves local state such as search queries and profile switches.

### 20. How does navigation work?

Main tabs change an index inside `AppShell`. Detail/form screens use `Navigator.push` with `MaterialPageRoute`, and `Navigator.pop` returns to the previous screen.

### 21. How does adding an expense update the UI?

The form calls `AppState.addExpense`, which changes the expense and activity lists and calls `notifyListeners`. Dependent screens rebuild automatically.

### 22. How are settlements tracked?

Each payment has an `isPaid` boolean. Toggling it triggers `notifyListeners`. The completed count and progress ratio are derived from payment state.

### 23. Is the debt optimization algorithm implemented?

No. The current project presents seeded optimized results to demonstrate the frontend flow. A production version would compute net balances and match debtors with creditors.

### 24. Is the app connected to a database?

No. It uses seeded in-memory data. This makes the frontend independently demonstrable, but data resets after restart.

### 25. What is Material 3?

Material 3 is the current generation of Google’s design system. It provides modern components, color schemes, typography, shapes, and interaction behavior.

### 26. What testing did you perform?

There are widget tests for dashboard rendering, add-expense navigation and bottom-action layout, and a 1280 × 720 desktop layout with exception checks. Static analysis also passes.

### 27. What was an important responsive bug and fix?

A row used stretched cross-axis alignment inside a vertically unbounded scroll view, producing infinite-height constraints on desktop. It was changed to start alignment. A fixed expense action area also received an explicit height to stop it covering the form on web.

### 28. What is an `InheritedNotifier`?

It is an inherited widget connected to a `Listenable` such as `ChangeNotifier`. Descendants can access the object and rebuild when it notifies them.

### 29. Why are private helper widgets used?

They divide large screens into focused, reusable, testable sections without exposing screen-specific components outside their file.

### 30. What would you build next?

I would add authentication, persistent models with IDs, group-specific repositories, actual split calculations, a debt simplification service, receipt storage, and integration tests.

---

## 35. Short answers for rapid revision

| Question | One-line answer |
|---|---|
| Entry point? | `main()` in `lib/main.dart` |
| Root widget? | `SettleUpApp` |
| First screen? | `AppShell` displaying `HomeScreen` |
| Shared state? | `AppState` + `ChangeNotifier` |
| State access? | `AppStateScope.of(context)` |
| Local state update? | `setState()` |
| Shared state update? | Change data, then `notifyListeners()` |
| Mobile navigation? | Material `NavigationBar` |
| Desktop navigation? | Custom 250px sidebar |
| Main responsive cutoff? | 900px for navigation |
| Expense formula? | `amount / selected participant count` |
| Search method? | case-insensitive `contains` |
| Form validation? | `GlobalKey<FormState>` and validators |
| Route opening? | `Navigator.push` |
| Route closing? | `Navigator.pop` |
| Data storage? | seeded in-memory lists |
| Backend? | not implemented |
| Real optimizer? | not implemented; UI demonstration only |
| Tests? | three Flutter widget tests |
| Platforms? | Android, Web, Windows |

---

## 36. Final 60-second project explanation

> “My project is SettleUp, a responsive group-expense management frontend built with Flutter and Dart. The app helps users see what they owe, what others owe them, add shared expenses, and follow a simplified settlement plan. I used Material 3 and a reusable design system for consistent cards, forms, colors, and navigation. The UI switches from bottom navigation on mobile to a sidebar on desktop. Shared application data is managed with ChangeNotifier and exposed through an InheritedNotifier, while local screen state uses setState. Adding an expense validates the form, calculates an equal per-person share, updates the expense and activity lists, and notifies listening widgets. Settlement payments can be marked paid, which updates an animated progress bar and completion message. The current version is a frontend prototype using seeded in-memory data; database persistence and the actual debt optimization algorithm are planned production extensions. The project includes automated mobile, navigation, and desktop layout tests.”

---

## 37. Final revision checklist

Before the viva, make sure you can explain these without reading:

- [ ] the problem SettleUp solves;
- [ ] `main()` → `SettleUpApp` → `AppStateScope` → `AppShell`;
- [ ] StatelessWidget versus StatefulWidget;
- [ ] `setState` versus `notifyListeners`;
- [ ] how `AppStateScope.of(context)` works;
- [ ] how expense validation and equal split work;
- [ ] why the mobile Add index is mapped specially;
- [ ] the main responsive breakpoints;
- [ ] how settlement progress is calculated;
- [ ] what is real interaction versus seeded demonstration data;
- [ ] the three automated tests; and
- [ ] the most important future improvements.

Good luck with your viva.
