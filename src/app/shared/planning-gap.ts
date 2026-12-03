import { Pipe, PipeTransform } from '@angular/core';
import { problemMessages } from '../core/problem-messages';

const GAPS: Record<string, string> = {
  ProgrammeVersion: 'Choose the programme version.',
  EnrollmentsOrGroups: 'Choose at least one learner or group.',
  Teachers: 'Choose at least one instructor.',
  PlanningPeriod: 'Set a planning period whose end is not before its start.',
  TimeWindows: 'Add at least one time window.',
  InvalidTimeWindow: 'A time window ends before it starts.',
  TrainingGroups: 'The school has no active training group.',
  ActiveEnrollments: 'The school has no active enrollment.',
  EnrollmentNotEffective: 'The enrollment is not in effect today.',
  TrainingGroup: 'The learner is not in a training group.',
  ProgrammeAssociation: 'The learner’s group has no programme version.',
  GroupCategoryMismatch: 'The group is for another licence category than the enrollment.',
  'Planning:PLANNING_INPUTS_INCOMPLETE':
    'Learning Tracking could not derive the remaining training from this draft.',
  'Planning:PROGRAMME_OR_TRAINING_NOT_FOUND':
    'The programme version, or the training record of a selected learner, was not found.',
  'Planning:ENROLLMENT_PROGRAMME_MISMATCH':
    'A selected learner follows another programme version than the draft.',
  'Planning:NO_ELIGIBLE_PARTICIPANTS': 'A selected group has nobody who can be planned.',
  'Planning:TEACHER_NOT_CURRENT':
    'A selected instructor no longer teaches at the school or is inactive.',
  'Planning:ENROLLMENT_NOT_ELIGIBLE':
    'A selected learner cannot be planned now: the enrollment is not active or has no training group.',
  'Planning:PLANNING_HORIZON_EXCEEDED':
    'The planning period is longer than the school allows (90 days).',
  'Planning:VEHICLE_NOT_ELIGIBLE':
    'A selected vehicle cannot be used with the chosen instructors, branch or licence category.',
  'Planning:PROGRAMME_VERSION_UNVERIFIED':
    'The programme version is not legally verified or not in effect for the planning period.',
  'Planning:CHECK_UNAVAILABLE':
    'The draft could not be checked against Learning Tracking when it was saved. Save it again to repeat the check.',
};

/** AC-007 / AC-009: a planning gap named by a service, in words. Unknown items are shown as they are. */
export function planningGap(item: string): string {
  if (GAPS[item]) return GAPS[item];
  if (item.startsWith('Planning:')) return problemMessages[item.slice(9)] ?? item.slice(9);
  return item;
}

@Pipe({ name: 'planningGap' })
export class PlanningGapPipe implements PipeTransform {
  transform(item: string): string {
    return planningGap(item);
  }
}
