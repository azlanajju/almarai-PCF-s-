# Example JSON Inputs for TemplateCreationPCF_Type2

This folder contains example JSON files that you can use as input values for the edit mode of the TemplateCreationPCF_Type2 component.

## Files

1. **example_template.json** - Example template data
2. **example_sections.json** - Example sections data
3. **example_cells.json** - Example cells data
4. **example_all_inputs.json** - Combined example showing all three inputs together

## How to Use

### In Power Apps / Dynamics 365

When configuring the PCF control, you can paste the JSON content into the respective input properties:

- **templatesJson**: Copy content from `example_template.json` (or use the object from `example_all_inputs.json`)
- **sectionsJson**: Copy content from `example_sections.json` (or use the array from `example_all_inputs.json`)
- **cellsJson**: Copy content from `example_cells.json` (or use the array from `example_all_inputs.json`)

### JSON Format Notes

#### Template JSON
- Can be a single object or an array with one object
- Required fields: `lstemplateid`, `lstemplatename`, `revisionnumber`, `templatetype`
- Optional fields: `instructions`, `headercontent`, `footercontent`

#### Sections JSON
- Must be an array of section objects
- Each section requires: `sectionid`, `sectionname`, `templateid`, `sortorder`
- `parentsectionid` can be `null` for top-level sections

#### Cells JSON
- Must be an array of cell objects
- Each cell requires: `cellid`, `celltype` ("row" or "column"), `cellname`, `sectionid`, `sortorder`, `cellfieldtype`, `isrequired`
- Optional fields: `options`, `hinttexts`, `unit`, `minvalue`, `maxvalue`
- For dropdown/choice fields, `options` should be comma-separated values (e.g., "Pass,Fail,Pending Review")

### Field Types Supported

The component supports the following `cellfieldtype` values:
- `text`
- `textinput`
- `multilinetext`
- `textarea`
- `number`
- `continuous`
- `date`
- `time`
- `yesno`
- `choice`
- `dropdown`
- `checkbox`
- `attachment`
- `file`
- `master`

### Example Usage

**Create Mode (No Inputs):**
- Leave all input properties empty
- Component will show an empty form for creating a new template

**Edit Mode (With Inputs):**
- Provide JSON in `templatesJson`, `sectionsJson`, and/or `cellsJson`
- Component will pre-populate the form with the provided data
- All fields remain editable

### Notes

- All IDs (templateid, sectionid, cellid) should be unique GUIDs or unique strings
- The `templateid` in sections should match the `lstemplateid` in the template
- The `sectionid` in cells should match an existing section's `sectionid`
- `sortorder` determines the display order (lower numbers appear first)
- `isrequired` can be `true`, `false`, `1`, `0`, or the string `"1"`/`"0"`

