/**
 * Plain explanations for the refusal codes the services return. The server decides and names the reason
 * (ProblemDetails `code`); this table only says it in words a person can act on. A code that is not listed
 * falls back to the generic text for its HTTP status and is shown as a reference.
 *
 * Some services answer with a code that names only the kind of refusal and put the reason into the `title`
 * of the response; see `statedReason`.
 */
export const problemMessages: Record<string, string> = {
  // Lessons and availability
  RESOURCE_UNAVAILABLE:
    'That time is not available for the selected learner, teacher, group or vehicle. Choose another time.',
  BUSINESS_RULE_REJECTED:
    'A scheduling rule does not allow this lesson at that time. Choose another time or review the school rules.',
  RULE_VERIFICATION_REQUIRED:
    'A mandatory scheduling rule is not verified yet, so lessons cannot be planned. The platform operator has to verify the rule catalogue.',
  RULE_VERSION_STALE: 'The scheduling rules changed. Reload and review before trying again.',
  CATEGORY_MISMATCH:
    'The licence category does not match the learner, teacher or vehicle. Check the selection.',
  CATEGORY_NOT_SUPPORTED: 'This vehicle does not support the selected licence category.',
  FUTURE_ACTUAL_INTERVAL: 'A lesson cannot be recorded as completed before it has ended.',
  ENROLLMENT_NOT_ACTIVE: 'This enrollment is no longer active, so the action is not available.',
  ENROLLMENT_NOT_ELIGIBLE: 'This enrollment is not eligible for the selected lesson.',
  REQUIREMENT_NOT_APPLICABLE:
    'There is no outstanding requirement of this kind for the enrollment, so an additional lesson cannot be linked to it.',
  TRAINING_REQUIREMENT_UNAVAILABLE:
    'Outstanding requirements could not be verified right now. Nothing was changed; try again later.',
  ELIGIBILITY_RECONCILIATION_PENDING:
    'A change of school membership or groups is still being applied. Try again in a moment.',
  ELIGIBILITY_TRANSITION_CONFLICT:
    'Another change of school membership or groups is in progress. Wait until it finishes.',
  VEHICLE_GATE_REQUIRED: 'The vehicle could not be verified right now. Try again later.',
  FUTURE_LESSONS_EXIST:
    'The vehicle still has future lessons. Move or cancel them before deactivating it.',
  // Planning
  DRAFT_INCOMPLETE:
    'The draft is incomplete. Fill in the items listed as missing before submitting.',
  INVALID_PLANNING_INPUTS:
    'The draft names learners, teachers, vehicles or time windows that do not fit the programme. Review the draft.',
  PLANNING_INPUTS_INCOMPLETE:
    'The programme does not provide everything needed to plan these learners. Check the programme and its lesson policy.',
  PLANNING_INPUTS_UNAVAILABLE: 'Planning inputs could not be read right now. Try again later.',
  PLANNING_POLICY_REQUIRED:
    'The programme version has no lesson planning policy (lesson length). Add it to the programme first.',
  PLANNING_RESOURCES_INCOMPLETE:
    'The draft lacks a teacher or a vehicle able to deliver the remaining lessons.',
  PROGRAMME_OR_PROGRESS_UNVERIFIED:
    'The programme or the learner’s progress is not verified, so a schedule cannot be requested yet.',
  PROGRAMME_NOT_APPLICABLE:
    'This programme version does not apply to the enrollment or the period.',
  PROGRAMME_NOT_ASSIGNED:
    'The enrollment has no programme yet. Assign it to a group with a programme first.',
  PROGRAMME_CATEGORY_MISMATCH: 'The programme is for another licence category than the enrollment.',
  NO_REMAINING_TRAINING_DEMAND:
    'These learners have no remaining lessons to plan under the programme.',
  NO_CONFIGURED_PLACEMENT_OPTIONS:
    'No lesson fits the selected time windows. Widen the windows or add teachers and vehicles.',
  PLANNING_HORIZON_EXCEEDED: 'The planning period is too long. Choose a shorter period.',
  PLANNING_LIMIT_EXCEEDED:
    'The request is too large to plan at once. Split it into smaller requests.',
  REMAINDER_NOT_PLANNABLE:
    'The training left does not divide into lessons of the configured length, and a shorter final lesson is not allowed. Change the lesson policy of the programme.',
  INVALID_PLANNING_POLICY:
    'The lesson planning policy of the programme version is not usable. Check the lesson length and the shortest final lesson.',
  REQUEST_NOT_SUBMITTED: 'Submit the request before generating a proposal.',
  REQUEST_STALE:
    'This request is out of date because a group, a rule, a resource or a reservation changed. Edit the draft and submit it again.',
  PROPOSAL_ALREADY_GENERATED:
    'A proposal was already generated for this revision. Open it, or edit the draft to plan again.',
  REQUEST_CONFIRMED: 'This request is already confirmed and cannot be changed.',
  PROPOSAL_STALE:
    'The proposal is out of date because something it relied on changed. Generate a new one.',
  GENERATION_LIMIT_REACHED:
    'The planner could not finish within its limit. Narrow the request: fewer learners, a shorter period or wider time windows.',
  // School
  ENROLLMENT_EXISTS:
    'This learner already has an active enrollment of that category in the school.',
  RELATIONSHIP_CONFLICT: 'This conflicts with an existing membership, group or assignment.',
  REMOVE_GROUP_FIRST: 'Remove the learner from the current group first.',
  GROUP_REASSIGNMENT_REQUIRES_REMOVAL:
    'Remove the learner from the current group before assigning another.',
  GROUP_CATEGORY_MISMATCH: 'The group is for another licence category than the enrollment.',
  ENROLLMENT_NOT_COMPLETABLE:
    'The enrollment cannot be completed yet: a current, ready completion report is required.',
  CURRENT_READY_COMPLETION_REPORT_REQUIRED:
    'Prepare a completion report that is ready and current before completing the enrollment.',
  INVITATION_TERMINAL: 'This invitation was already accepted, revoked or has expired.',
  SCHEDULING_REJECTED:
    'Scheduling did not accept this change, usually because lessons depend on it. Review the affected lessons first.',
  ACTIVATION_INTEGRATION_NOT_READY:
    'This change needs the scheduling service, which is not connected in this environment.',
  // Learning records, readiness, assessments
  SOURCE_STALE: 'The data this relied on changed in the meantime. Reload and try again.',
  COMPLETED_SOURCE_REQUIRED: 'Only a lesson that was actually completed can be recorded.',
  PRACTICAL_RECORD_EXISTS: 'This lesson already has a practical record. Open it to correct it.',
  THEORY_RECORD_EXISTS: 'This lesson already has a theory record. Open it to correct it.',
  TOPIC_PROGRAMME_MISMATCH: 'The topic does not belong to the learner’s programme.',
  PROGRAMME_VERSION_UNVERIFIED:
    'The programme version is not legally verified or not in effect. Choose a verified version.',
  VEHICLE_NOT_ELIGIBLE:
    'The vehicle cannot be used with this instructor, branch or licence category.',
  RESERVATION_AUTHORITY_UNAVAILABLE:
    'Availability across schools cannot be checked right now. Nothing was booked; try again later.',
  CONFIRMATION_NOT_PENDING:
    'You already confirmed this version. Ask the school to correct the record if the facts are wrong.',
  DISPUTED_VERSION_CLOSED: 'This version was disputed. Correct the record to create a new version.',
  READINESS_REQUIREMENTS_NOT_SATISFIED:
    'Readiness cannot be approved: not all prerequisites are satisfied.',
  READINESS_EVALUATION_STALE:
    'The readiness evaluation is out of date. Evaluate again before deciding.',
  CURRENT_READINESS_APPROVAL_REQUIRED:
    'A current readiness approval is required before this assessment result can be recorded.',
  ASSESSMENT_NOT_READY: 'The learner is not approved as ready for this assessment.',
  ASSESSMENT_NOT_APPLICABLE: 'This assessment does not apply to the enrollment at that time.',
  ASSESSMENT_WITHOUT_VALID_APPROVAL:
    'The result cannot be recorded as valid: there was no valid readiness approval at the time of the assessment.',
  MARK_OUTSIDE_PINNED_SCALE: 'The mark is outside the scale of this assessment.',
  APPOINTMENT_ALREADY_RECORDED: 'A result is already recorded for this appointment.',
  PUBLISHED_CURRICULUM_IMMUTABLE:
    'A published programme version cannot be edited. Create a new version.',
  PUBLISHED_PERIOD_OVERLAP: 'Another published version already covers this period.',
  NOT_DRAFT: 'Only a draft version can be changed.',
  NOT_PUBLISHED: 'Only a published version can be retired.',
  // Assistant
  PREVIEW_STALE:
    'Something changed since the action was shown. Ask the assistant to prepare it again.',
  PREVIEW_NOT_EXECUTABLE:
    'This action can no longer be carried out, usually because it expired. Ask for it again.',
  PREVIEW_NOT_CONFIRMABLE:
    'This action can no longer be confirmed. Ask the assistant to prepare it again.',
  PREVIEW_NOT_AVAILABLE: 'This action is no longer available.',
  CONFIRMATION_MISMATCH:
    'The confirmation does not match the action that was shown. Review it again.',
  LESSON_ACTIONS_DISABLED:
    'Carrying out assistant actions is switched off in this environment. Use the schedule page.',
  EXECUTION_IN_PROGRESS:
    'Another assistant action is still being carried out. Wait for its outcome.',
  // Further refusals a person can meet
  ACCESS_DENIED: 'You do not have permission for this action in this school.',
  AUTHORIZATION_EXPIRED: 'The permission check took too long and expired. Try again.',
  AUTHORITY_EXPIRED: 'The permission check took too long and expired. Try again.',
  ADMISSION_EXPIRED: 'The permission check took too long and expired. Try again.',
  CROSS_MIDNIGHT_SESSION: 'A lesson cannot run across midnight. Choose a time within one day.',
  TIMESTAMP_PRECISION_UNSUPPORTED: 'Use whole seconds for the start and end time.',
  ROSTER_CHANGED: 'The group roster changed. Reload and try again.',
  INVALID_ROSTER: 'The group has no current learners for this lesson.',
  AMBIGUOUS_PARTICIPANT:
    'The learner or the group could not be identified unambiguously. Check the selection.',
  AMBIGUOUS_PROGRAMME_ASSOCIATION:
    'More than one programme matches. Choose the programme version explicitly.',
  GROUP_INTERVAL_INVALID: 'The dates of the group assignment are not valid.',
  GROUP_DEMAND_REQUIRES_EXPLICIT_SPLIT:
    'The remaining lessons of the group cannot be planned as one block. Plan the learners separately.',
  ENROLLMENT_BINDING_CHANGED:
    'The enrollment changed while the request was prepared. Reload and try again.',
  INVALID_VEHICLE_OWNERSHIP:
    'The vehicle could not be verified for this school. Check the vehicle or try again later.',
  INVALID_SCHOOL_RULE: 'The rule is not valid: check its type, value, unit, scope and dates.',
  HARD_CONSTRAINTS_UNSATISFIED:
    'No schedule satisfies all mandatory rules and availabilities. Widen the time windows, add teachers or vehicles, or shorten the period.',
  PROFILE_REQUIRED: 'This person has no profile of the required role yet.',
  OPERATION_KEY_REUSE: 'This request was already used for different data. Start the action again.',
  LOCAL_COMMIT_CANNOT_ABORT: 'The change was already applied and cannot be aborted.',
  DURATION_EXPLANATION_REQUIRED:
    'Explain why fewer teaching minutes than the lesson interval are recorded.',
  RETRY_REQUIRED: 'The service was busy. Try the same action again.',
  DEPENDENCY_UNAVAILABLE:
    'A required service could not be reached, so nothing was changed. Try again later.',
  DATABASE_UNAVAILABLE:
    'The service could not reach its data. Check the result before trying again.',
  TOO_FEW_TIME_OPTIONS: 'The request offers fewer possible times than the lessons it has to place.',
  TIME_OPTIONS_UNAVAILABLE:
    'The offered times are not available for the people or vehicles involved. Add other time windows.',
  RULE_LIMIT_REACHED: 'A legal or school limit would be exceeded at the offered times.',
  LESSONS_CANNOT_BE_COMBINED:
    'Each lesson fits on its own, but they cannot all be placed together. Widen the time windows or add resources.',
  IDENTITY_UNRESOLVED:
    'The identity of a learner is on hold or not established. An administrator has to correct it under Reviews & audit first.',
  IDENTITY_HOLD_EXISTS: 'This enrollment already has an open identity hold.',
  ENROLLMENT_PROGRAMME_MISMATCH: 'A selected learner follows another programme version.',
  NO_ELIGIBLE_PARTICIPANTS: 'A selected group has nobody who can be planned.',
  PROVIDER_NOT_CONFIGURED: 'This function is not connected in this environment.',
};

/**
 * Codes that name only the kind of refusal. User Management, Vehicle Management, Authentication, Document
 * Management, Notifications, Chat and Learning Tracking answer with them and give the reason in the `title` of
 * the response. A refused permission is not
 * among them: it is always explained in the words of this table.
 */
const categoryCodes = new Set([
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'RESOURCE_CONFLICT',
  'BUSINESS_RULE_REJECTED',
]);

/**
 * Reasons Learning Tracking states in the title of a refusal that a page acts on, not only shows: it offers the
 * existing record, reads the lesson again or names the roster. Learning Tracking keeps these sentences unchanged.
 */
export const learningReasons = {
  theoryRecordExists: 'This lesson already has a theory record. Correct that record instead.',
  sourceStale: 'The lesson changed after it was verified. Verify the lesson again.',
  rosterMismatch: 'The submitted learners differ from the group roster of this lesson.',
} as const;

/** Titles that only repeat the kind of refusal. They are not a reason, so the text of the code or status stays. */
const titlesWithoutReason = new Set([
  'Resource not found.',
  'Resource not found or not visible.',
  'The request is invalid.',
  'The request is not valid.',
  'The request conflicts with the current state of the resource.',
  'The command conflicts with current state.',
  'The command violates a business rule.',
  'The operation could not be completed.',
  'The request could not be completed.',
]);

/**
 * The reason a service gave in its own words, or null when the response names only the kind of refusal. Titles
 * of server failures are never shown.
 */
export function statedReason(status: number, code?: string | null, title?: unknown): string | null {
  if (status >= 500 || !code || !categoryCodes.has(code) || typeof title !== 'string') return null;
  const reason = title.trim();
  return reason && !titlesWithoutReason.has(reason) ? reason.slice(0, 240) : null;
}

/**
 * True when a failed command may still have taken effect, so its outcome has to be looked up before anything else is
 * tried. A service that refuses before any effect answers 503 with its own code; that is a definite refusal, not an
 * unknown outcome. Unknown are: no answer, a gateway or server failure, and a failure while the data was being stored.
 */
export function outcomeUnknown(status: number, code?: string | null): boolean {
  if (status === 0 || status === 500 || status === 502 || status === 504) return true;
  return status === 503 && (!code || code === 'RETRY_REQUIRED' || code === 'DATABASE_UNAVAILABLE');
}
