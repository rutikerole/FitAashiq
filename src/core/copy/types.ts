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

export interface CopyLine {
  id: string // e.g. 'pr-07'
  m: Moment
  t: string // the line. Tokens allowed: {name} {days} {streak} {exercise}
  // Gender token {g:masc|fem} allowed sparingly; lines using it are
  // skipped when the user's sex is unspecified.
  savage?: true // only shown when Savage mode is on
}
