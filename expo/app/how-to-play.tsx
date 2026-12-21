import { ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { display, lamps } from "@/lib/brand";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

const sections = [
  {
    title: "Play",
    steps: [
      "Type the six-character code from your host's screen, or open the join link they sent.",
      "Add your name and pick an avatar, then choose Join game. You play as a guest: no account needed.",
      "Wait in the lobby. Your host starts when everyone is in.",
      "Tap one answer before the timer runs out. Your first answer is final, and faster correct answers score more.",
    ],
  },
  {
    title: "Share in Teams",
    steps: [
      "Hosts start a quiz on the QuizPulse website and choose Copy message for Teams chat in the lobby.",
      "Paste it into the Teams chat, meeting chat or channel and send it.",
      "Workmates open the link in a browser or type the code here.",
    ],
  },
];

export default function HowToPlayScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: space.margin, paddingTop: space.inset, paddingBottom: insets.bottom + space.group }}
    >
      {sections.map((section, s) => (
        <View key={section.title} style={{ marginTop: s === 0 ? 0 : space.group }}>
          <RNText className="text-foreground" style={{ fontFamily: display.bold, fontSize: 22, lineHeight: 28 }}>
            {section.title}
          </RNText>
          {section.steps.map((step, i) => {
            const lamp = lamps[i % lamps.length] ?? lamps[0];
            return (
              <View key={step} className="mt-item flex-row gap-item">
                <View
                  style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: lamp.fill, alignItems: "center", justifyContent: "center" }}
                >
                  <RNText style={{ fontFamily: display.bold, fontSize: 15, lineHeight: 20, color: lamp.ink }}>{i + 1}</RNText>
                </View>
                <Text className="flex-1 text-[17px] leading-[24px]">{step}</Text>
              </View>
            );
          })}
        </View>
      ))}
      <View style={{ marginTop: space.group }}>
        <RNText className="text-foreground" style={{ fontFamily: display.bold, fontSize: 22, lineHeight: 28 }}>
          If a link is blocked
        </RNText>
        <Text className="mt-item text-[17px] leading-[24px] text-muted-foreground">
          Company policies can still block links or tabs, on a work phone too. QuizPulse cannot override them. Ask IT to review the
          QuizPulse site address, and use only a device or browser your company permits.
        </Text>
      </View>
    </ScrollView>
  );
}
