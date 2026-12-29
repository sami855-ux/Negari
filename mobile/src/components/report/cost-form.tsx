import { StyleSheet, View } from "react-native"
import { amountOf, money } from "@/lib/format"
import { useText } from "@/lib/i18n"
import { colors } from "@/lib/theme"
import type { CostKind } from "@/lib/types"
import { Chips } from "../chips"
import { Field } from "../field"
import { Text } from "../text"

const KINDS: CostKind[] = ["MATERIAL", "LABOR", "TRANSPORT", "OTHER"]
export type CostDraft = { kind: CostKind; name: string; quantity: string; unit: string; unitPrice: string }
export const emptyCost: CostDraft = { kind: "MATERIAL", name: "", quantity: "1", unit: "", unitPrice: "" }

export const isCostReady = ({ name, quantity, unitPrice }: CostDraft) => name.trim().length >= 2 && Boolean(amountOf(quantity)) && amountOf(unitPrice) !== null

export const costValues = ({ kind, name, quantity, unit, unitPrice }: CostDraft) => ({
  kind,
  name: name.trim(),
  quantity: amountOf(quantity),
  unit: unit.trim(),
  unitPrice: amountOf(unitPrice),
})

export const CostForm = ({ value, onChange, hasTried }: { value: CostDraft; onChange: (value: CostDraft) => void; hasTried: boolean }) => {
  const { t } = useText()
  const { kind, name, quantity, unit, unitPrice } = value
  const set = (key: keyof CostDraft) => (text: string) => onChange({ ...value, [key]: text })
  const total = (amountOf(quantity) ?? 0) * (amountOf(unitPrice) ?? 0)
  return (
    <>
      <Chips wrap value={kind} onChange={set("kind")} options={KINDS.map((key) => ({ key, name: t(`cost.${key}`) }))} />
      <Field label={t("cost.name")} placeholder={t(`cost.${kind}.name`)} value={name} onChangeText={set("name")} maxLength={100} error={hasTried && name.trim().length < 2 ? t("cost.needName") : undefined} />
      <View style={styles.pair}>
        <View style={styles.grow}>
          <Field
            label={t("cost.quantity")}
            value={quantity}
            onChangeText={set("quantity")}
            keyboardType="decimal-pad"
            selectTextOnFocus
            error={hasTried && !amountOf(quantity) ? t("cost.needNumber") : undefined}
          />
        </View>
        <View style={styles.grow}>
          <Field label={t("cost.unit")} placeholder={t(`cost.${kind}.unit`)} value={unit} onChangeText={set("unit")} maxLength={20} autoCapitalize="none" />
        </View>
      </View>
      <Field label={t("cost.price")} value={unitPrice} onChangeText={set("unitPrice")} keyboardType="decimal-pad" error={hasTried && amountOf(unitPrice) === null ? t("cost.needNumber") : undefined} />
      <View style={styles.total}>
        <Text look="strong" style={styles.grow}>
          {t("cost.total")}
        </Text>
        <Text look="title">{money(total)}</Text>
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  pair: { flexDirection: "row", gap: 12 },
  total: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, borderRadius: 28, backgroundColor: colors.fill },
})
