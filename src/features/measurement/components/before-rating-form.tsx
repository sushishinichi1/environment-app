import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { RatingSelector } from "@/src/features/measurement/components/rating-selector";
import type { BeforeRatingInput, PlaceType } from "@/src/types/subjective-rating";

interface BeforeRatingFormProps {
  disabled?: boolean;
  value: BeforeRatingInput;
  errorMessage: string | null;
  onChange: (value: BeforeRatingInput) => void;
}

const PLACE_TYPE_OPTIONS: readonly { value: PlaceType; label: string }[] = [
  { value: "river", label: "\u5ddd\u8fba" },
  { value: "park", label: "\u516c\u5712" },
  { value: "city", label: "\u90fd\u5e02" },
  { value: "indoor", label: "\u5c4b\u5185" },
  { value: "other", label: "\u305d\u306e\u4ed6" },
];

export function BeforeRatingForm({
  disabled = false,
  value,
  errorMessage,
  onChange,
}: BeforeRatingFormProps) {
  return (
    <View style={styles.form}>
      <Text style={styles.title}>{"\u6e2c\u5b9a\u524d\u5165\u529b"}</Text>
      <View style={styles.field}>
        <Text style={styles.label}>{"\u5834\u6240\u306e\u540d\u524d\uff08\u5fc5\u9808\uff09"}</Text>
        <TextInput
          editable={!disabled}
          onChangeText={(placeName) => onChange({ ...value, placeName })}
          placeholder={"\u4f8b: \u99c5\u524d\u306e\u516c\u5712"}
          style={[styles.input, disabled && styles.disabledInput]}
          value={value.placeName}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{"\u5834\u6240\u30bf\u30a4\u30d7"}</Text>
        <View style={styles.chips}>
          {PLACE_TYPE_OPTIONS.map((option) => {
            const selected = value.placeType === option.value;
            return (
              <Pressable
                accessibilityRole="button"
                disabled={disabled}
                key={option.value}
                onPress={() => onChange({ ...value, placeType: option.value })}
                style={[styles.chip, selected && styles.selectedChip, disabled && styles.disabledInput]}>
                <Text style={[styles.chipText, selected && styles.selectedChipText]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <RatingSelector
        disabled={disabled}
        label={"\u5c45\u5fc3\u5730"}
        onChange={(comfort) => onChange({ ...value, comfort })}
        value={value.comfort}
      />
      <RatingSelector
        disabled={disabled}
        label={"\u75b2\u52b4\u611f"}
        onChange={(fatigue) => onChange({ ...value, fatigue })}
        value={value.fatigue}
      />
      <RatingSelector
        disabled={disabled}
        label={"\u6691\u3055\u306e\u611f\u899a"}
        onChange={(heat) => onChange({ ...value, heat })}
        value={value.heat}
      />
      <RatingSelector
        disabled={disabled}
        label={"\u9a12\u97f3\u611f"}
        onChange={(noise) => onChange({ ...value, noise })}
        value={value.noise}
      />

      <View style={styles.field}>
        <Text style={styles.label}>{"\u4efb\u610f\u30e1\u30e2"}</Text>
        <TextInput
          editable={!disabled}
          multiline
          onChangeText={(note) => onChange({ ...value, note })}
          style={[styles.input, styles.noteInput, disabled && styles.disabledInput]}
          value={value.note}
        />
      </View>

      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    borderColor: "#d8e1db",
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: "#ffffff",
    gap: 16,
    padding: 16,
  },
  title: {
    color: "#17221c",
    fontSize: 18,
    fontWeight: "700",
  },
  field: {
    gap: 8,
  },
  label: {
    color: "#51645a",
    fontSize: 13,
    fontWeight: "700",
  },
  input: {
    borderColor: "#c9d6cf",
    borderRadius: 8,
    borderWidth: 1,
    color: "#17221c",
    fontSize: 16,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteInput: {
    minHeight: 88,
    textAlignVertical: "top",
  },
  disabledInput: {
    opacity: 0.55,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderColor: "#c9d6cf",
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  selectedChip: {
    backgroundColor: "#246b53",
    borderColor: "#246b53",
  },
  chipText: {
    color: "#17221c",
    fontSize: 14,
    fontWeight: "700",
  },
  selectedChipText: {
    color: "#ffffff",
  },
  errorText: {
    color: "#93443c",
    fontSize: 14,
    lineHeight: 20,
  },
});
