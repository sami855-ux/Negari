import { Eye, EyeOff, Search, X } from "@/components/icons"
import { type ComponentProps, type ReactNode, useState } from "react"
import { Pressable, StyleSheet, Switch as NativeSwitch, TextInput, type TextInputProps, View } from "react-native"
import Animated, { FadeIn, FadeOut } from "react-native-reanimated"
import { useText } from "@/lib/i18n"
import { useTone } from "@/lib/session"
import { colors, fonts, noOutline } from "@/lib/theme"
import { IconButton } from "./button"
import { Text } from "./text"

type FieldProps = TextInputProps & { label: string; hint?: string; error?: string; right?: ReactNode; ref?: ComponentProps<typeof TextInput>["ref"] }

export const Field = ({ label, hint, error, right, multiline, style, onFocus, onBlur, ref, ...props }: FieldProps) => {
  const tone = useTone()
  const [isFocused, setIsFocused] = useState(false)
  const note = error ?? hint
  return (
    <View style={styles.field}>
      <Text look="label">{label}</Text>
      <View style={[styles.box, isFocused && { borderColor: tone.base, backgroundColor: colors.white }, error && { borderColor: colors.danger, backgroundColor: colors.white }]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.faint}
          selectionColor={tone.base}
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
          {...props}
          onFocus={(event) => {
            setIsFocused(true)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setIsFocused(false)
            onBlur?.(event)
          }}
          style={[styles.input, multiline && styles.multiline, style]}
        />
        {right}
      </View>
      {note && (
        <Animated.View key={note} entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)}>
          <Text look="small" color={error ? colors.danger : colors.muted} accessibilityLiveRegion={error ? "polite" : "none"}>
            {note}
          </Text>
        </Animated.View>
      )}
    </View>
  )
}

export const PasswordField = (props: Omit<FieldProps, "right" | "secureTextEntry">) => {
  const { t } = useText()
  const [isVisible, setIsVisible] = useState(false)
  return (
    <Field
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!isVisible}
      right={
        <IconButton
          icon={isVisible ? EyeOff : Eye}
          label={t(isVisible ? "auth.hidePassword" : "auth.showPassword")}
          color={colors.muted}
          size={20}
          onPress={() => setIsVisible(!isVisible)}
        />
      }
    />
  )
}

export const SearchField = ({ value, onChangeText, placeholder }: { value: string; onChangeText: (value: string) => void; placeholder: string }) => {
  const { t } = useText()
  return (
    <View style={[styles.box, styles.search]}>
      <Search size={19} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, styles.searchInput]}
      />
      {value !== "" && <IconButton icon={X} label={t("remove")} size={18} color={colors.muted} onPress={() => onChangeText("")} />}
    </View>
  )
}

type SwitchProps = { label: string; hint?: string; value: boolean; onChange: (value: boolean) => void }

export const Switch = ({ label, hint, value, onChange }: SwitchProps) => {
  const tone = useTone()
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} accessibilityLabel={label} style={styles.switch}>
      <View style={styles.switchText}>
        <Text look="strong">{label}</Text>
        {hint && (
          <Text look="small" color={colors.muted}>
            {hint}
          </Text>
        )}
      </View>
      <NativeSwitch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: tone.base, false: "#cdd4d7" }}
        thumbColor={colors.white}
        {...{ activeThumbColor: colors.white }}
        importantForAccessibility="no"
        accessibilityElementsHidden
      />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  box: { flexDirection: "row", alignItems: "center", borderWidth: 2, borderColor: colors.fill, borderRadius: 20, backgroundColor: colors.fill, paddingRight: 5 },
  input: { flex: 1, minHeight: 54, paddingHorizontal: 17, paddingVertical: 13, fontSize: 16, fontFamily: fonts.regular, color: colors.ink, minWidth: 0, ...noOutline },
  multiline: { minHeight: 124, paddingTop: 16, lineHeight: 23 },
  search: { paddingLeft: 17, borderRadius: 26 },
  searchInput: { minHeight: 48, paddingHorizontal: 11, paddingVertical: 8 },
  switch: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, paddingVertical: 10 },
  switchText: { flex: 1 },
})
