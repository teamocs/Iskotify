import { PLANS, type PlanId } from '@iskotify/utils/plans'
import type { PlanPrices } from '../../services/premiumTypes'
import { ChoiceGroup, ChoiceRow } from '../onboarding/ChoiceRow'

interface Props {
  selected: PlanId
  onSelect: (plan: PlanId) => void
  prices: PlanPrices
  disabled?: boolean
}

/**
 * The Full Access plans as one radio group: length, price, and price per month. A plan
 * whose price isn't known (Google Play hasn't answered) shows its length only.
 */
export function PlanPicker({ selected, onSelect, prices, disabled }: Props) {
  return (
    <ChoiceGroup accessibilityRole="radiogroup" accessibilityLabel="Choose a plan">
      {PLANS.map(plan => {
        const p = prices[plan.id]
        return (
          <ChoiceRow
            key={plan.id}
            mode="radio"
            label={plan.label}
            description={p && [p.price, p.perMonth && `${p.perMonth} a month`].filter(Boolean).join(', ')}
            selected={plan.id === selected}
            disabled={disabled}
            onPress={() => onSelect(plan.id)}
          />
        )
      })}
    </ChoiceGroup>
  )
}
