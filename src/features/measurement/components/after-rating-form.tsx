import { StyleSheet, Text, TextInput, View } from "react-native";

import { RatingSelector } from "@/src/features/measurement/components/rating-selector";
import type { AfterRatingInput } from "@/src/types/subjective-rating";

interface AfterRatingFormProps {
  value: AfterRatingInput;
  errorMessage: string | null;
  onChange: (value: AfterRatingInput) => void;
}

export function AfterRatingForm({ value, errorMessage, onChange }: AfterRatingFormProps) {
  return (
    <View style={styles.form}>
      <Text style={styles.title}>{"\u6e2c\u5b9a\u5f8c\u8a55\u4fa1"}</Text>
      <RatingSelector
        label={"\u5c45\u5fc3\u5730"}
        onChange={(comfort) => onChange({ ...value, comfort })}
        value={value.comfort}
      />
      <RatingSelector
        label={"\u843d\u3061\u7740\u304d"}
        onChange={(calm) => onChange({ ...value, calm })}
        value={value.calm}
      />
      <RatingSelector
        label={"\u9a12\u97f3\u611f"}
        onChange={(noise) => onChange({ ...value, noise })}
        value={value.noise}
      />
      <RatingSelector
        label={"\u81ea\u7136\u3092\u611f\u3058\u305f\u5ea6\u5408\u3044"}
        onChange={(nature) => onChange({ ...value, nature })}
        value={value.nature}
      />
      <RatingSelector
        label={"\u307e\u305f\u6ede\u5728\u3057\u305f\u3044\u304b"}
        onChange={(revisit) => onChange({ ...value, revisit })}
        value={value.revisit}
      />

      <View style={styles.field}>
        <Text style={styles.label}>{"\u4efb\u610f\u30e1\u30e2"}</Text>
        <TextInput
          multiline
          onChangeText={(note) => onChange({ ...value, note })}
          style={[styles.input, styles.noteInput]}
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
  errorText: {
    color: "#93443c",
    fontSize: 14,
    lineHeight: 20,
  },
});
