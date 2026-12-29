import { StyleSheet, View } from "react-native"
import { categoryName } from "@/lib/format"
import { useGet } from "@/lib/hooks"
import { useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Category } from "@/lib/types"
import { CategoryMark } from "./bits"
import { Press } from "./press"
import { Text } from "./text"

export const CategoryGrid = ({ value, onChange }: { value: string; onChange: (id: string) => void }) => {
  const tone = useTone()
  const { data } = useGet<Category[]>("/categories", { staleTime: 10 * 60_000 })
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {data?.map((category) => {
        const isOn = value === category.id
        return (
          <Press
            key={category.id}
            onPress={() => onChange(isOn ? "" : category.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: isOn }}
            style={[styles.item, isOn && { borderColor: tone.base, backgroundColor: tone.soft }]}
          >
            <CategoryMark category={category} size={36} />
            <Text look="label" numberOfLines={2} style={styles.name}>
              {categoryName(category)}
            </Text>
          </Press>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  item: { flexBasis: "47%", flexGrow: 1, minHeight: 60, flexDirection: "row", alignItems: "center", gap: 10, padding: 11, borderWidth: 1.5, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.white },
  name: { flex: 1 },
})
