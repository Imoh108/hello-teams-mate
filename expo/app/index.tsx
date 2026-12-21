import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text as RNText, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeaderActions } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { AVATARS, CODE_LENGTH, cleanCode, display, joinUrl, lamps } from "@/lib/brand";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { keyboardScrollProps, useEntrance } from "@/lib/motion";
import { radius, space, useThemeColors } from "@/lib/theme";

const PLAYER_KEY = "qp.player";

export default function JoinScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const enter = useEntrance("join");
  const params = useLocalSearchParams<{ code?: string }>();

  const [code, setCode] = useState(cleanCode(params.code ?? ""));
  const [codeFocused, setCodeFocused] = useState(false);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string>(AVATARS[0]);
  const [codeError, setCodeError] = useState("");
  const [nameError, setNameError] = useState("");

  // A join link that opens the app fills the code.
  useEffect(() => {
    if (params.code) setCode(cleanCode(params.code));
  }, [params.code]);

  // Name and avatar start from last time's.
  useEffect(() => {
    AsyncStorage.getItem(PLAYER_KEY)
      .then((saved) => {
        if (!saved) return;
        const player = JSON.parse(saved) as { name?: string; avatar?: string };
        if (player.name) setName(player.name);
        const known = AVATARS.find((a) => a === player.avatar);
        if (known) setAvatar(known);
      })
      .catch(() => undefined);
  }, []);

  const join = async () => {
    const player = name.trim();
    const missingCode = code.length < CODE_LENGTH;
    setCodeError(missingCode ? `Enter all ${CODE_LENGTH} characters from your host's screen` : "");
    setNameError(player ? "" : "Add a name so your host can see you");
    if (missingCode || !player) return;
    AsyncStorage.setItem(PLAYER_KEY, JSON.stringify({ name: player, avatar })).catch(() => undefined);
    await WebBrowser.openBrowserAsync(joinUrl(code, player, avatar));
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <HeaderActions actions={[{ icon: "questionmark.circle", label: "How to play", onPress: () => router.push("/how-to-play") }]} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        {...keyboardScrollProps}
        contentContainerStyle={{ ...readable, paddingTop: space.inset, paddingBottom: space.group }}
      >
        <Animated.View entering={enter(0)} style={{ paddingHorizontal: space.margin }}>
          <Text className="text-[15px] text-muted-foreground">Code from your host's screen</Text>
          <View className="mt-item">
            <View className="flex-row gap-stack">
              {Array.from({ length: CODE_LENGTH }, (_, i) => {
                const char = code[i];
                const lamp = lamps[i % lamps.length] ?? lamps[0];
                const next = codeFocused && i === Math.min(code.length, CODE_LENGTH - 1) && !char;
                return (
                  <View
                    key={i}
                    style={{
                      flex: 1,
                      height: 72,
                      marginLeft: i === CODE_LENGTH / 2 ? space.stack : 0,
                      borderRadius: radius.control,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: char ? lamp.fill : colors.secondary,
                      borderWidth: 2,
                      borderColor: next ? colors.primary : char ? lamp.fill : colors.secondary,
                      // A lit lamp throws its own colour onto the stage floor.
                      boxShadow: char ? `0px 6px 16px ${lamp.fill}66` : undefined,
                    }}
                  >
                    {char ? (
                      <RNText style={{ fontFamily: display.bold, fontSize: 34, lineHeight: 41, color: lamp.ink }}>{char}</RNText>
                    ) : (
                      // The lamp, switched off.
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: lamp.fill, opacity: next ? 1 : 0.45 }} />
                    )}
                  </View>
                );
              })}
            </View>
            <TextInput
              accessibilityLabel="Join code"
              value={code}
              onChangeText={(text) => {
                const cleaned = cleanCode(text);
                if (cleaned.length > code.length) tick();
                setCode(cleaned);
                setCodeError("");
              }}
              onFocus={() => setCodeFocused(true)}
              onBlur={() => setCodeFocused(false)}
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="off"
              caretHidden
              selectionColor="transparent"
              className="web:outline-none"
              style={[StyleSheet.absoluteFill, { color: "transparent", backgroundColor: "transparent" }]}
            />
          </View>
          {codeError ? <Text className="mt-stack text-[15px] text-destructive">{codeError}</Text> : null}
        </Animated.View>

        <Animated.View entering={enter(1)} style={{ marginTop: space.group, paddingHorizontal: space.margin }}>
          <Text className="text-[15px] text-muted-foreground">Your name</Text>
          <Input
            accessibilityLabel="Your name"
            value={name}
            onChangeText={(text) => {
              setName(text);
              setNameError("");
            }}
            placeholder="Sarah K."
            autoCapitalize="words"
            autoComplete="name"
            textContentType="nickname"
            returnKeyType="done"
            maxLength={40}
            className="mt-item min-h-[52px] text-[17px]"
          />
          {nameError ? <Text className="mt-stack text-[15px] text-destructive">{nameError}</Text> : null}
        </Animated.View>

        <Animated.View entering={enter(2)} style={{ marginTop: space.group }}>
          <Text className="px-margin text-[15px] text-muted-foreground">Your avatar</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            accessibilityRole="radiogroup"
            contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.item, paddingTop: space.item }}
          >
            {AVATARS.map((a) => {
              const selected = a === avatar;
              return (
                <Pressable
                  key={a}
                  accessibilityRole="radio"
                  accessibilityLabel={`Avatar ${a}`}
                  accessibilityState={{ checked: selected }}
                  aria-checked={selected}
                  onPress={() => {
                    tick();
                    setAvatar(a);
                  }}
                  className="active:opacity-80"
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 30,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.secondary,
                    borderWidth: 3,
                    borderColor: selected ? colors.primary : colors.secondary,
                  }}
                >
                  <RNText style={{ fontSize: 30, lineHeight: 38 }}>{a}</RNText>
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>
      </ScrollView>

      <View className="bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + space.item }}>
        <View style={readable}>
          <Button onPress={join} className="min-h-[56px]">
            Join game
          </Button>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
