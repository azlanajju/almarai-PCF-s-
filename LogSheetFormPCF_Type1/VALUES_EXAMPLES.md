# Values JSON Input Examples

This document provides example JSON inputs for displaying existing values in the LogSheet Form PCF control for **Edit** and **View** modes.

## Input Properties

The control accepts two new properties:

1. **displayMode** - Set to `"edit"` or `"view"` (default: `"edit"`)
2. **valuesJson** - JSON string containing the record(s) with field values

---

## Display Modes

### Edit Mode (`displayMode = "edit"`)
- Fields are editable
- Add/Delete record buttons are visible
- Users can modify values
- Output updates in real-time

### View Mode (`displayMode = "view"`)
- Fields are read-only (grayed out)
- Add/Delete buttons are hidden
- Users can only view data
- No output updates

---

## Values JSON Structure

The `valuesJson` should contain an array of record objects, or a single record object.

### Single Record Example

```json
{
  "entryid": "entry-001",
  "templatename": "Daily Production Log",
  "submittedat": "2024-01-15T10:30:00Z",
  "submittedby": "John Doe",
  "remarks": "All production targets met",
  "values": [
    {
      "sectionname": "Production Details",
      "fieldlabel": "Production Date",
      "value": "2024-01-15"
    },
    {
      "sectionname": "Production Details",
      "fieldlabel": "Shift",
      "value": "Morning"
    },
    {
      "sectionname": "Production Details",
      "fieldlabel": "Production Quantity",
      "value": "1500"
    }
  ]
}
```

### Multiple Records Example

```json
[
  {
    "entryid": "entry-001",
    "templatename": "Daily Production Log",
    "submittedat": "2024-01-15T10:30:00Z",
    "submittedby": "John Doe",
    "remarks": "All production targets met",
    "values": [
      {
        "sectionname": "Production Details",
        "fieldlabel": "Production Date",
        "value": "2024-01-15"
      },
      {
        "sectionname": "Production Details",
        "fieldlabel": "Shift",
        "value": "Morning"
      }
    ]
  },
  {
    "entryid": "entry-002",
    "templatename": "Daily Production Log",
    "submittedat": "2024-01-16T14:45:00Z",
    "submittedby": "John Doe",
    "remarks": "Minor issues with temperature control",
    "values": [
      {
        "sectionname": "Production Details",
        "fieldlabel": "Production Date",
        "value": "2024-01-16"
      },
      {
        "sectionname": "Production Details",
        "fieldlabel": "Shift",
        "value": "Afternoon"
      }
    ]
  }
]
```

---

## Field Value Formats

### Date Fields
```json
{
  "sectionname": "Production Details",
  "fieldlabel": "Production Date",
  "value": "2024-01-15"
}
```
- Format: `YYYY-MM-DD`
- Example: `"2024-01-15"`

### Time Fields
```json
{
  "sectionname": "Production Details",
  "fieldlabel": "Start Time",
  "value": "14:30"
}
```
- Format: `HH:MM`
- Example: `"14:30"` or `"09:15"`

### Number Fields
```json
{
  "sectionname": "Production Details",
  "fieldlabel": "Production Quantity",
  "value": "1500"
}
```
- Can be string or number
- Example: `"1500"` or `1500`

### Text Fields
```json
{
  "sectionname": "Quality Check",
  "fieldlabel": "Inspector Name",
  "value": "Jane Smith"
}
```
- Plain text string
- Example: `"Jane Smith"`

### Choice/Dropdown Fields
```json
{
  "sectionname": "Production Details",
  "fieldlabel": "Shift",
  "value": "Morning"
}
```
- Must match one of the options exactly
- Example: `"Morning"`, `"Afternoon"`, `"Night"`

### Multiline Text Fields
```json
{
  "sectionname": "Quality Check",
  "fieldlabel": "Remarks",
  "value": "All quality checks passed successfully"
}
```
- Can contain multiple lines
- Example: `"Line 1\nLine 2"`

---

## Complete Example

See `example_values.json` for a complete example with multiple records and all field types.

---

## Usage in Power Apps

### Edit Mode
```
PCFControl.DisplayMode = "edit"
PCFControl.ValuesJson = JSON(RecordsCollection, JSONFormat.Compact)
```

### View Mode
```
PCFControl.DisplayMode = "view"
PCFControl.ValuesJson = JSON(RecordsCollection, JSONFormat.Compact)
```

### Without Values (New Form)
```
PCFControl.DisplayMode = "edit"
// Don't set ValuesJson, or set it to empty string
```

---

## Important Notes

1. **Section Names**: Must exactly match the section names in your `sectionsJson`
2. **Field Labels**: Must exactly match the field labels in your `fieldmapsJson`
3. **Value Types**: Values can be strings, numbers, or null
4. **Missing Values**: If a field is not included in the values array, it will be empty/null
5. **Nested Sections**: Use the same section name for nested sections (they're identified by hierarchy)

---

## Field Matching

The form matches values using:
- `sectionname` - Must match exactly
- `fieldlabel` - Must match exactly

Example:
- If your section is named "Production Details" in `sectionsJson`
- And your field is labeled "Production Date" in `fieldmapsJson`
- Then your value must have:
  ```json
  {
    "sectionname": "Production Details",
    "fieldlabel": "Production Date",
    "value": "2024-01-15"
  }
  ```

