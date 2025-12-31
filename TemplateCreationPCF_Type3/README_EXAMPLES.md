# Example JSON Inputs for TemplateCreationPCF_Type3

This folder contains example JSON files that you can use as input values for the edit mode of the TemplateCreationPCF_Type3 component.

## Files

1. **example_template.json** - Example template data
2. **example_sections.json** - Example sections data (with parent-child relationships)
3. **example_fieldmaps.json** - Example field maps (with field properties embedded)

## How to Use

### In Power Apps / Dynamics 365

When configuring the PCF control, you can paste the JSON content into the respective input properties:

- **templatesJson**: Copy content from `example_template.json`
- **sectionsJson**: Copy content from `example_sections.json`
- **fieldMapsJson**: Copy content from `example_fieldmaps.json`

### JSON Format Notes

#### Template JSON
- Can be a single object or an array with one object
- Required fields: `templateid`, `templatename`, `templatetype`
- Optional fields: `description`

#### Sections JSON
- Must be an array of section objects
- Each section requires: `sectionid`, `sectionname`, `templateid`, `sortorder`
- `parentsectionid` can be `null` for top-level sections, or reference another section's `sectionid` for nested sections
- Sections support hierarchical structure (parent-child relationships)

#### Field Maps JSON
- Must be an array of field map objects
- Field maps **link fields to sections** and define the order within each section
- **Field properties are embedded in each field map** (matching LogSheetFormPCF_Type3 format)
- Each field map requires:
  - `sectionfieldmapid` - Unique identifier for the field map
  - `sectionid` - Must reference an existing section
  - `fieldid` - Unique identifier for the field
  - `sortorder` - Display order within the section (lower numbers appear first)
  - `fieldlabel` - Field label/name
  - `fieldtype` - Field type (text, number, date, dropdown, etc.)
  - `isrequired` - Whether the field is required
- Optional fields: `options`, `placeholders`, `unit`, `minvalue`, `maxvalue`
- For dropdown/choice fields, `options` should be comma-separated values (e.g., "Pass,Fail,Pending Review")
- The same `fieldid` can appear in multiple field maps (reusability), but each map has its own embedded field properties

### Field Types Supported

The component supports the following `fieldtype` values:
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
- Create sections, fields, and field maps using the UI

**Edit Mode (With Inputs):**
- Provide JSON in `templatesJson`, `sectionsJson`, and/or `fieldMapsJson`
- Component will pre-populate the form with the provided data
- Field definitions will be extracted from fieldMaps automatically
- All fields remain editable

### Key Concepts

#### Field Maps with Embedded Field Properties

In Type3, **field properties are embedded directly in field maps**:
- Each field map contains both the mapping (section, fieldid, sortorder) and the field properties (fieldlabel, fieldtype, options, etc.)
- This matches the LogSheetFormPCF_Type3 input/output format
- The same `fieldid` can appear in multiple field maps, but each map has its own embedded field properties
- This allows flexibility while maintaining compatibility with the form component

**Note:** The Template Creation UI provides a "Fields" tab for better UX (managing field definitions separately), but internally fields are extracted from fieldMaps when loading input, and embedded into fieldMaps when outputting.

### Notes

- All IDs (templateid, sectionid, fieldid, sectionfieldmapid) should be unique GUIDs or unique strings
- The `templateid` in sections should match the `templateid` in the template
- The `sectionid` in field maps must reference an existing section's `sectionid`
- The `fieldid` in field maps is a unique identifier for the field (can be reused across maps)
- `sortorder` determines the display order (lower numbers appear first)
- `isrequired` can be `true`, `false`, `1`, `0`, or the string `"1"`/`"0"`
- `parentsectionid` allows creating hierarchical section structures
- Field properties (`fieldlabel`, `fieldtype`, `options`, `placeholders`, `unit`, `minvalue`, `maxvalue`, `isrequired`) are embedded in each field map entry

