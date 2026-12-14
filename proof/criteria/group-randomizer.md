# Classroom group randomizer

Words used below: a **group size rule** is either "groups of about X" (GRP-1) or "split into Y groups" (GRP-2). A **constraint** can be about a tag (for example "leader") or about one value of a multiple choice attribute (for example Gender = Female). "A student with X" means a student who has that tag or that value.

Constraints are listed in **priority** order, highest first. Each one can be marked **strict**. A strict constraint is never broken by generating (CON-12). Every other constraint is met whenever it can be, and when it cannot, the app gets as close as it can (CON-16) and flags the exception (CON-13). CON-1 to CON-10 say what it means to meet each kind of constraint. The group size rule always holds, whatever the constraints.

## CLS-1: Create classes and add students

You can create several classes by name, open one, and add students to it by name. Each class keeps its own students. For example, after creating "Period 1" and "Period 2" and adding Ada and Ben to Period 1 and Cleo to Period 2, Period 1 lists only Ada and Ben, and Period 2 lists only Cleo. A blank class name or student name adds nothing.

## CLS-2: Classes are saved in the browser

Classes, students, attributes and which student has what are saved in the browser's local storage as you go, with no save button and no server. For example, if you add Ada to Period 1, tag Ada "leader", set Ada's Gender to Female and reload the page, all of that is still there. Nothing is sent over the network.

## ATTR-1: Tag attributes

You can create a tag attribute such as "disruptive" or "natural leader" and attach it to or remove it from any student. A student with the tag shows a label with the tag's name, both in the class list and in generated groups. A student without it shows no such label.

## ATTR-2: Multiple choice attributes

You can create a multiple choice attribute by giving it a name and its values separated by commas, for example "Gender" with "Male, Female, Non-binary, Other". Each student can have one of those values, or none. Only the listed values can be picked. The student's label shows the chosen value, both in the class list and in generated groups. Picking another value replaces the label, and picking none removes it.

## GRP-1: Groups of about X students

Choosing "groups of about X" puts every student in exactly one group. Group sizes never differ by more than 1, and the number of groups is the one that brings the average size closest to X. For example, 18 students in groups of about 5 gives sizes 5, 5, 4, 4 (not 5, 5, 5, 3 and not 6, 6, 6). 3 students in groups of about 5 gives one group of 3.

## GRP-2: Split into Y groups

Choosing "split into Y groups" puts every student in exactly one of exactly Y groups, with sizes differing by no more than 1. For example, 18 students into 4 groups gives sizes 5, 5, 4, 4. In either mode, leaving the number empty or entering zero shows a message and no groups, and so does asking for more groups than there are students.

## GRP-3: Groups are random

Generating again can give a different result, and no allowed arrangement is left out. For example, 6 students split into 2 groups can be arranged in 10 ways, and generating many times shows all 10.

## CON-1: Every group has a student with X, if possible

With this constraint, every group contains at least one student with X. If there are fewer such students than groups, as many groups as possible get one, groups are still generated, and the groups without one are flagged. For example, 2 leaders and 3 groups gives 2 groups with one leader each and 1 group without, which is flagged. (If this constraint is marked strict, that same case is refused instead, as in CON-12.)

## CON-2: No fewer than N students with X

Every group contains at least N students with X, and may contain more. For example, "no fewer than 2 leaders" with 6 leaders and 3 groups puts 2 leaders in every group.

## CON-3: No more than N students with X

Every group contains at most N students with X, and may contain fewer. For example, "no more than 1 disruptive" never puts two disruptive students together.

## CON-4: Exactly N students with X

Every group contains exactly N students with X. For example, "exactly 2 Female" with 6 female students and 3 groups puts exactly 2 in each.

## CON-5: Spread X evenly across groups

The number of students with X differs by no more than 1 between any two groups. If you pick a multiple choice attribute without picking a value, this holds for every one of its values. For example, 5 leaders across 3 groups gives 2, 2 and 1.

## CON-6: Group members have X in common

For a multiple choice attribute with no value picked, everyone in a group has the same value (students with no value are only grouped with each other). For a tag or a single value, the members of a group either all have it or all lack it. For example, "Gender in common" with 6 male and 6 female students in groups of about 3 gives only single-gender groups.

## CON-7: Group members do not have X in common

For a multiple choice attribute with no value picked, no two students in a group have the same value. For a tag or a single value, no group has two students with it. For example, with 4 male, 4 female and 4 non-binary students in groups of about 3, every group has one of each.

## CON-8: Two students must be together

You can pick two students who must be in the same group, and they are whenever the group size rule and any constraints ahead of this one allow it.

## CON-9: Two students must be apart

You can pick two students who must not be in the same group, and they are not whenever the group size rule and any constraints ahead of this one allow it.

## CON-10: A group with X must also have Y

Every group containing a student with X also contains a student with Y (the same student may have both). It only works in that direction: a group may have Y without X. For example, "every group with a shy student must also have a mentor" keeps shy students in groups that have a mentor.

## CON-11: Several constraints work together

You can add several constraints. If one arrangement can satisfy all of them at once, the generated groups satisfy all of them, whatever their priority order, while still following the group size rule. A valid arrangement is found even when pure luck would almost never hit one (for example 30 students in 10 groups, each needing exactly one captain, with five fixed pairs). Removing a constraint stops it applying.

## CON-12: Strict constraints are never broken by generating

Every constraint has a "strict" option, off by default, that you can turn on and off. Strict constraints are outside the priority order: generated groups satisfy every strict constraint, wherever it sits in the list, even if that means breaking a constraint listed above it. If no arrangement can satisfy the group size rule and every strict constraint, the app shows a message and no groups. For example, "Ada and Ben must be together" and "Ada and Ben must be apart", both strict, shows the message. If only one of them is strict, groups are generated, the strict one is met and the other is flagged. A strict "every group has a student with X" with fewer such students than groups also shows the message.

## CON-13: Broken constraints are flagged

A constraint that the groups on screen do not satisfy is flagged, instead of generation failing. The flag sits in the group that is the exception and names what the constraint is about: its tag, attribute or value, or its two students. For example, with "no fewer than 2 leaders", 5 leaders and 3 groups, only the group with 1 leader is flagged, with a flag naming "leader". "Together" flags both students' groups, "apart" flags the group holding both, and "spread evenly", which is about all groups at once, shows at least one flag somewhere. A group that breaks two constraints has a flag for each. A constraint that is met has no flag. Flags follow manual moves: moving a student so that a constraint (strict or not) is broken flags it, and moving them back removes the flag.

## CON-14: Priority follows the order constraints are added

By default a constraint has higher priority than every constraint added after it, and the list shows them in that order. When two cannot both be met, the higher one is met. A higher constraint is never given up, even partly, to satisfy any number of lower ones. A lower constraint still counts wherever it does not cost a higher one anything. For example, with groups of 2, "Ada with Ben", then "Ben with Cleo", then "Cleo with Dev" keeps Ada with Ben and Cleo with Dev, and breaks only the middle one.

## CON-15: Drag constraints to change priority

You can click and drag a constraint onto another one's place in the list. It takes that place, the others shift along, and its strict setting goes with it. The next generation uses the new order. For example, with "Ada and Ben together" above "Ada and Ben apart", dragging the second onto the first makes the next groups keep them apart.

## CON-16: Constraints that cannot be met come as close as possible

When a constraint cannot be fully met, given the students in the class, the group size rule, the strict constraints and the constraints of higher priority, groups are still generated and miss it by as little as possible. For "at least", "at most" and "exactly", the miss is the number of students short or over, added up across groups. For "every group has" and "X needs Y", it is the number of groups that break it. For "not in common", it is the number of students too many in groups. For "in common", it is the number of mixed groups. For "spread evenly", it is the gap between the group with the most and the group with the fewest. For example, "no fewer than 2 leaders" with 5 leaders and 3 groups gives 2, 2 and 1, never 3, 2 and 0. Arrangements that are equally close can all come up.

## MOVE-1: Move students between groups

After generating, you can move any student to another group. Only that student moves, keeping their labels, even if this makes sizes uneven, leaves a group empty, or goes against a constraint.

## NAME-1: Group names

Generated groups are named "Group 1", "Group 2" and so on. You can rename any group, and the name stays when students are moved. A newly generated grouping starts with the default names again.

## SHARE-1: Screen share view

A screen share button shows the groups with only the group names (including edited ones) and student names. No attribute labels, attribute names or attribute values appear anywhere on the screen, and neither do broken-constraint flags or any other sign of them: a grouping with flags looks exactly like one without. Leaving the view returns you to the same groups with their labels and flags.

## SAVE-1: Save named groupings

You can save the current grouping under a name. A class can have several saved groupings, each listed by name, and each can be opened to see its group names, members and their labels. They are only listed under their own class, and are still there after reloading the page. Saving without a name shows a message and saves nothing. Generating new groups never changes a saved grouping.

## SAVE-2: Saved groupings are edited and stored automatically

A saved grouping, whether just saved or opened from the list, can be edited like a new one: move students, rename groups and use screen share. Every change is stored immediately with no save button, so it is still there after reloading, and other saved groupings are not affected.
