import { View } from 'react-native'
import { router } from 'expo-router'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { InsetGroup, InsetRow } from '../ui/InsetGroup'
import { Skeleton } from '../ui/Skeleton'
import type { NextStep } from '../../utils/todayNextStep'

/**
 * The next step Today leads with, as one slim row: on Practice the mock is the
 * screen's one maroon action.
 */
export function NextStepRow({ step }: { step: Extract<NextStep, { kind: 'loading' | 'task' }> }) {
  const { theme: t } = useTheme()
  return (
    <View testID="next-step">
      <InsetGroup inset={false} header="Next" headerLevel={2}>
        {step.kind === 'loading' ? (
          <View style={{ backgroundColor: t.surface }}>
            <Skeleton accessible label="Loading your next step" height={56} radius={radius.group} />
          </View>
        ) : (
          <InsetRow
            icon={step.icon}
            title={step.title}
            subtitle={step.detail}
            accessibilityLabel={`${step.actionLabel}, ${step.title}, ${step.detail}`}
            numberOfLines={3}
            onPress={() => router.push(step.route as never)}
          />
        )}
      </InsetGroup>
    </View>
  )
}
