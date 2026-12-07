# Native elements

Every NativeScript core view is a tag, written in lower camel case as in NativeScript's XML:

- **Layouts**: `stackLayout`, `gridLayout`, `flexboxLayout`, `wrapLayout`, `absoluteLayout`, `dockLayout`, `rootLayout`
- **Views**: `label`, `button`, `image`, `activityIndicator`, `progress`, `htmlView`, `webView`, `placeholder`
- **Inputs**: `textField`, `textView`, `switch`, `slider`, `datePicker`, `timePicker`, `listPicker`, `searchBar`,
  `segmentedBar`
- **Containers**: `page`, `scrollView`, `contentView`, `actionBar`, `tabView`, `listView`, `frame`

## Properties

An attribute sets the view's property of that name.

- **A static attribute is a string**, as NativeScript's XML gives it, and the property converts it:
  `isEnabled='false'`, `columns='*, auto'`, `color='red'`, `fontSize='18'`.
- **A dynamic value reaches the view as it is**: `items={{this.colors}}` gives a ListPicker the array,
  `date={{this.when}}` a DatePicker the `Date`, `isEnabled={{this.valid}}` a boolean.
- **Dotted names set a nested property**: `ios.position='right'` on an `actionItem`.
- `class` and `id` work as in NativeScript, for CSS and for finding views in [tests](/guide/testing).

```gts
<gridLayout columns='*, auto' rows='auto, *' class='card'>
  <label text={{@contact.name}} fontWeight='bold' />
  <switch col='1' checked={{@contact.starred}} />
  <image row='1' colSpan='2' src={{@contact.photo}} stretch='aspectFill' />
</gridLayout>
```

## Text

Text inside a `label`, `button`, `textField`, `textView` or `span` becomes its `text`:

```gts
<label>{{this.count}} left</label>
<button>Save</button>
```

Text anywhere else (between two buttons in a layout) has no view to go in, and is dropped.

## Events

`{{on}}` listens to NativeScript's events, with their own data. Like `fn`, `hash`, `array`, `eq`, `neq`, `and`, `or`,
`not`, `lt`, `lte`, `gt` and `gte`, it's one of Ember's built-in keywords, so a template uses it without importing it:

```gts
<button {{on 'tap' this.save}} />
<textField {{on 'returnPress' this.submit}} {{on 'textChange' this.typed}} />
<stackLayout {{on 'swipe' this.swiped}} {{on 'longPress' this.menu}} />
<page {{on 'navigatedTo' this.refresh}} />
```

Gestures (`tap`, `doubleTap`, `longPress`, `swipe`, `pan`, `pinch`, `rotation`, `touch`) work on any view.
`event.currentTarget` is the element; its `view` is the NativeScript view.

## Children that go into a property

Some views take children as properties rather than as child views. ember-nativescript does what NativeScript's XML
builder does:

```gts
<actionBar title='Contacts'>
  <navigationButton text='Back' {{on 'tap' @nav.back}} />
  {{#if this.editing}}
    <actionItem text='Done' ios.position='right' {{on 'tap' this.done}} />
  {{/if}}
</actionBar>

<label>
  <formattedString>
    <span text='Bold ' fontWeight='bold' />
    <span text={{this.rest}} />
  </formattedString>
</label>
```

| Child                                                            | Goes into                                                                      |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `actionBar` in `page`                                            | `page.actionBar`                                                               |
| `navigationButton` in `actionBar`                                | `actionBar.navigationButton`                                                   |
| `actionItem` in `actionBar`                                      | `actionBar.actionItems`, in template order (`{{#if}}` and `{{#each}}` keep it) |
| a view in `actionItem`                                           | `actionItem.actionView`                                                        |
| `formattedString` in `label`, `button`, `textField`, `textView`  | `formattedText`                                                                |
| `span` in `formattedString`                                      | `spans`                                                                        |
| `segmentedBarItem` in `segmentedBar`, `tabViewItem` in `tabView` | `items`                                                                        |
| a view in `tabViewItem`                                          | `tabViewItem.view`                                                             |

A screen's `<actionBar>` goes into its page. When it goes away (inside an `{{#if}}`), the page gets a blank one.

## Styles

NativeScript's CSS applies, from `app.css` or a `style` attribute: a subset of the web's, with sizes in device
independent pixels and no units. Its [styling docs](https://docs.nativescript.org/guide/styling) list the properties.

```css
.title {
  font-size: 24;
  font-weight: bold;
  color: #e04e39;
}
```
