export type Moment =
  | 'onboarding_welcome'
  | 'onboarding_step'
  | 'onboarding_injury'
  | 'plan_ready'
  | 'workout_start'
  | 'rest_timer'
  | 'set_done'
  | 'last_set'
  | 'new_pr'
  | 'workout_done'
  | 'streak_kept'
  | 'streak_broken'
  | 'comeback_short'
  | 'comeback_long'
  | 'rest_day'
  | 'deload'
  | 'plan_completed'
  | 'leg_day'
  | 'empty_history'
  | 'body_weight_logged'
  | 'coming_soon_diet'
  | 'coming_soon_focus'
  | 'coming_soon_tasks'
  | 'coming_soon_goals'
  | 'excuse_tired'
  | 'excuse_no_time'
  | 'excuse_no_mood'
  | 'excuse_work'
  | 'excuse_sore'
  | 'excuse_weather'
  | 'excuse_party'
  | 'excuse_travel'
  | 'excuse_sick'
  | 'excuse_injured'
  // Purana Tu vs Naya Tu (ADR-028): a set that beat last time's, and one that didn't.
  | 'ghost_beat'
  | 'ghost_under'
  // The very first finished workout (ADR-029): its summary line and its card's line.
  | 'first_date'

export interface CopyLine {
  id: string
  m: Moment
  /** Tokens: {name} {days} {streak} {exercise}; gender token {g:masc|fem}. */
  t: string
  /** Only shown when Savage mode is on. */
  savage?: true
  /**
   * Pushes: all-out effort, shame for skipping, depth or load cues, or doubting tiredness. Never
   * shown to someone whose plan or health says go gently (CopyContext.gentle).
   */
  push?: true
}
