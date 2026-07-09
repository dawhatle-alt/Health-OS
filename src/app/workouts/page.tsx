'use client';

import { ModulePage } from '@/components/ModulePage';
import { workouts } from '@/lib/demo-data';

const rows = workouts.slice(0, 16).map((workout) => ({
  ...workout,
  durationMin: `${workout.durationMin} min`,
  calories: `${workout.calories} kcal`,
  recoveryScore: `${workout.recoveryScore}`
}));

export default function WorkoutsPage() {
  return (
    <ModulePage
      title="Exercise & Recovery"
      subtitle="Workout logging with type, duration, intensity, calories, recovery score, notes, and Oura readiness context."
      primaryAction="Add workout"
      secondaryAction="Import workouts"
      metrics={[
        { label: 'Workouts', value: '24', detail: 'Last 10 weeks.', trend: 1 },
        { label: 'Avg duration', value: '43 min', detail: 'Strength, zone 2, intervals, mobility.', trend: 0, tone: 'secondary' },
        { label: 'Avg recovery', value: '76', detail: 'Recovery score on workout days.', trend: -1, tone: 'warning' },
        { label: 'High intensity', value: '6', detail: 'Interval sessions to compare with HRV.', trend: 1, tone: 'primary' }
      ]}
      chart={{
        title: 'Recovery after workouts',
        data: workouts.slice(0, 16).reverse().map((workout) => ({
          date: workout.workoutAt.slice(5),
          recovery: workout.recoveryScore,
          calories: workout.calories
        })),
        dataKey: 'recovery',
        secondaryKey: 'calories',
        type: 'bar'
      }}
      rows={rows}
      columns={[
        { key: 'workoutAt', label: 'Date' },
        { key: 'type', label: 'Type' },
        { key: 'durationMin', label: 'Duration' },
        { key: 'intensity', label: 'Intensity' },
        { key: 'calories', label: 'Calories' },
        { key: 'recoveryScore', label: 'Recovery' },
        { key: 'notes', label: 'Notes' }
      ]}
      tableTitle="Workout log"
    />
  );
}
