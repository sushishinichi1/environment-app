import { Pressable, StyleSheet, Text, View } from "react-native";

interface RatingSelectorProps {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export function RatingSelector({ label, value, disabled = false, onChange }: RatingSelectorProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.options}>
        {VALUES.map((option) => {
          const selected = option === value;
          return (
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              key={option}
              onPress={() => onChange(option)}
              style={[
                styles.option,
                selected && styles.selectedOption,
                disabled && styles.disabledOption,
              ]}>
              <Text style={[styles.optionText, selected && styles.selectedOptionText]}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  label: {
    color: "#51645a",
    fontSize: 13,
    fontWeight: "700",
  },
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  option: {
    alignItems: "center",
    borderColor: "#c9d6cf",
    borderRadius: 8,
    borderWidth: 1,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  selectedOption: {
    backgroundColor: "#246b53",
    borderColor: "#246b53",
  },
  disabledOption: {
    opacity: 0.5,
  },
  optionText: {
    color: "#17221c",
    fontSize: 15,
    fontWeight: "700",
  },
  selectedOptionText: {
    color: "#ffffff",
  },
});
