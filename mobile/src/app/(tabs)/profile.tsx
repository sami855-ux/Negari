import Constants from "expo-constants"
import { router, useIsFocused } from "expo-router"
import { Bell, Camera, ChevronRight, CircleHelp, ClipboardList, Globe, KeyRound, Languages, LogOut, type LucideIcon } from "lucide-react-native"
import { type ReactNode, useEffect, useState } from "react"
import { ActivityIndicator, Linking, ScrollView, StyleSheet, View } from "react-native"
import { Avatar, Rise, RoleTag } from "@/components/bits"
import { LanguageSwitch } from "@/components/language-switch"
import { Press } from "@/components/press"
import { TabHeader } from "@/components/screen"
import { Confirm } from "@/components/sheet"
import { Text } from "@/components/text"
import { toast } from "@/components/toast"
import { api } from "@/lib/api"
import { appendFile } from "@/lib/files"
import { date } from "@/lib/format"
import { useConfig, useSend } from "@/lib/hooks"
import { explain, useText } from "@/lib/i18n"
import { useOutbox } from "@/lib/outbox"
import { choosePhotos } from "@/lib/photos"
import { askForPush, pushStatus } from "@/lib/push"
import { useMe, useSession, useTone } from "@/lib/session"
import { colors } from "@/lib/theme"
import type { Me } from "@/lib/types"

type RowProps = { icon: LucideIcon; title: string; hint?: string; onPress?: () => void; right?: ReactNode; danger?: boolean; isLast?: boolean }

const Row = ({ icon: Icon, title, hint, onPress, right, danger, isLast }: RowProps) => {
  const inside = (
    <>
      <Icon size={21} color={danger ? colors.danger : colors.ink} />
      <View style={styles.rowText}>
        <Text look="strong" color={danger ? colors.danger : colors.ink}>
          {title}
        </Text>
        {hint && (
          <Text look="small" color={colors.muted}>
            {hint}
          </Text>
        )}
      </View>
      {right ?? (onPress && !danger && <ChevronRight size={20} color={colors.faint} />)}
    </>
  )
  const style = [styles.row, !isLast && styles.divided]
  return onPress ? (
    <Press depth={0.985} onPress={onPress} style={style}>
      {inside}
    </Press>
  ) : (
    <View style={style}>{inside}</View>
  )
}

const Picture = () => {
  const { t } = useText()
  const me = useMe()
  const tone = useTone()
  const { update } = useSession()
  const [isBusy, setIsBusy] = useState(false)
  const change = async () => {
    setIsBusy(true)
    try {
      const [photo] = await choosePhotos(1)
      if (!photo) return
      const form = new FormData()
      await appendFile(form, "avatar", photo)
      update(await api<Me>("/me/avatar", { method: "POST", body: form }))
      toast.success(t("profile.pictureSaved"))
    } catch (error) {
      toast.error(explain(error))
    } finally {
      setIsBusy(false)
    }
  }
  return (
    <Press onPress={change} disabled={isBusy} accessibilityLabel={t("profile.picture")}>
      <Avatar person={me} size={78} />
      <View style={[styles.camera, { backgroundColor: tone.base }]}>{isBusy ? <ActivityIndicator size={12} color={colors.white} /> : <Camera size={14} color={colors.white} />}</View>
    </Press>
  )
}

export default function ProfilePage() {
  const { t } = useText()
  const me = useMe()
  const { signOut, update } = useSession()
  const config = useConfig()
  const isFocused = useIsFocused()
  const { items } = useOutbox()
  const [push, setPush] = useState("unavailable")
  const [isLeaving, setIsLeaving] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const { send } = useSend<Me>({ onDone: update })

  useEffect(() => {
    if (isFocused) pushStatus().then(setPush)
  }, [isFocused])

  const togglePush = async () => {
    if (push === "granted" || push === "denied") return Linking.openSettings()
    if (await askForPush()) toast.success(t("push.on"))
    setPush(await pushStatus())
  }

  return (
    <View style={styles.page}>
      <TabHeader title={t("tab.profile")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Rise style={styles.person}>
          <Picture />
          <View style={styles.rowText}>
            <Text look="heading">{me.username}</Text>
            {me.email && (
              <Text look="small" color={colors.muted} numberOfLines={1}>
                {me.email}
              </Text>
            )}
            <View style={styles.role}>
              <RoleTag role={me.role} />
              {me.region && (
                <Text look="small" color={colors.muted}>
                  {me.region.name}
                </Text>
              )}
            </View>
          </View>
        </Rise>

        <Rise order={1} style={styles.card}>
          {me.role === "CITIZEN" && <Row icon={ClipboardList} title={t("reports.mine")} onPress={() => router.push("/reports")} />}
          <Row icon={KeyRound} title={t("profile.account")} onPress={() => router.push("/account")} />
          <Row icon={Languages} title={t("profile.language")} right={<LanguageSwitch onChange={(locale) => send({ path: "/me", method: "PATCH", body: { locale } })} />} isLast={push === "unavailable"} />
          {push !== "unavailable" && (
            <Row icon={Bell} title={t("profile.notifications")} hint={t(push === "granted" ? "profile.notificationsOn" : "profile.notificationsOff")} onPress={togglePush} isLast />
          )}
        </Rise>

        <Rise order={2} style={styles.card}>
          <Row icon={CircleHelp} title={t("profile.help")} onPress={() => router.push("/help")} isLast={!config?.webUrl} />
          {config?.webUrl && (
            <Row
              icon={Globe}
              title={t("profile.web")}
              hint={me.role === "OFFICER" || me.role === "ADMIN" ? t("profile.webHint") : undefined}
              onPress={() => Linking.openURL(config.webUrl).catch(() => {})}
              isLast
            />
          )}
        </Rise>

        <Rise order={3} style={styles.card}>
          <Row icon={LogOut} title={t("profile.signOut")} danger onPress={() => setIsLeaving(true)} isLast />
        </Rise>

        <Text look="small" color={colors.muted} center>
          {t("profile.since", { date: date(me.createdAt) })}
          {"\n"}
          {t("profile.version", { version: Constants.expoConfig?.version ?? "" })}
        </Text>
      </ScrollView>
      <Confirm
        open={isLeaving}
        onClose={() => setIsLeaving(false)}
        title={t("profile.signOutAsk")}
        hint={items.length ? t("profile.signOutUnsent") : undefined}
        action={t("profile.signOut")}
        busy={isBusy}
        onConfirm={async () => {
          setIsBusy(true)
          await signOut()
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { width: "100%", maxWidth: 720, alignSelf: "center", gap: 18, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32 },
  person: { flexDirection: "row", alignItems: "center", gap: 16, paddingBottom: 6 },
  camera: { position: "absolute", right: -3, bottom: -3, width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: colors.paper, alignItems: "center", justifyContent: "center" },
  role: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 5 },
  card: { paddingHorizontal: 16, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.white },
  row: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 11 },
  divided: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { flex: 1, gap: 1 },
})
