/**
 * The example renderer sets, each drawing a live form: plain HTML, DialKit, React Aria and shadcn/ui. The
 * sets live in examples/renderers, to copy; fieldspec itself ships no look.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { editorStyles, SpecEditorView } from '#examples/editor.tsx';
import { htmlRenderers, htmlStyles } from '#examples/renderers/html.tsx';
import { define } from '#src/index.ts';
import { FormView, useForm, useFormState, useSpecEditor, useSpecEditorState } from '#src/react/index.tsx';
import { Footer, Heading, Nav, Page, REPO } from './chrome.tsx';
import { Code, Json } from './Code.tsx';
import { cardSource, DialKitDemo } from './DialKit.tsx';
import { meetupSource, ReactAriaDemo } from './ReactAria.tsx';
import { deploySource, ShadcnDemo } from './Shadcn.tsx';
import './styles.css';

const teamSpec = define({
  fields: {
    team: { type: 'string', default: 'Forms', required: true },
    members: {
      type: 'array',
      namedBy: 'name',
      render: { type: 'accordion', props: { open: 'first', addLabel: 'Add a member' } },
      items: {
        type: 'object',
        fields: {
          name: { type: 'string', placeholder: 'Who' },
          role: { type: 'string', suggestions: { $state: '/roles' }, placeholder: 'Pick or type one' },
          focus: { type: 'enum', options: ['build', 'design', 'write'], default: 'build', render: 'segmented' },
        },
      },
      default: [
        { name: 'Ada', role: 'Engineer', focus: 'build' },
        { name: 'Lin', role: 'Designer', focus: 'design' },
        { name: 'Sam', role: 'Writer', focus: 'write' },
      ],
    },
    roles: { type: 'array', items: { type: 'string' }, default: ['Engineer', 'Designer', 'Writer'], label: 'Roles to suggest' },
    links: { type: 'record', values: { type: 'url' }, default: { docs: 'https://gkurt.com/fieldspec/' } },
  },
});

const teamSource = `import { FormView, useForm } from "fieldspec/react";
import { htmlRenderers, htmlStyles } from "./renderers/html"; // copied from fieldspec's examples/renderers

const team = define({
  fields: {
    members: {
      type: "array",
      namedBy: "name", // each section is headed by its member's name
      render: { type: "accordion", props: { open: "first" } },
      items: { type: "object", fields: {
        name: { type: "string" },
        role: { type: "string", suggestions: { $state: "/roles" } }, // offers what /roles holds
        …
      } },
    },
    roles: { type: "array", items: { type: "string" } },
    links: { type: "record", values: { type: "url" } },
  },
});

<style>{htmlStyles}</style>
<FormView form={useForm(team)} renderers={htmlRenderers} />`;

function HtmlDemo() {
  const form = useForm(teamSpec);
  const { json } = useFormState(form);
  return (
    <div className="aria-demo">
      <figure>
        <figcaption>examples/renderers/html</figcaption>
        <div className="card form-card">
          <FormView form={form} renderers={htmlRenderers} />
        </div>
      </figure>
      <figure>
        <figcaption>form.json()</figcaption>
        <Json value={json} className="aria-json" />
      </figure>
    </div>
  );
}

const editorSource = `import { useSpecEditor, useSpecEditorState, FormView, useForm } from "fieldspec/react";
import { SpecEditorView, editorStyles } from "./editor"; // copied from fieldspec's examples/editor.tsx

const editor = useSpecEditor({
  spec,
  generate: (description, spec) => writeSpec(description, spec), // your model, with prompt(registry)
  describe: (spec) => describeSpec(spec), // your model, with describePrompt()
});
const { spec, stale, replaces } = useSpecEditorState(editor);

editor.rename("/fields/members/items/fields/name", "handle"); // namedBy follows
editor.setKind("/fields/team", "enum"); // starts its options
editor.applyJson(text); // { ok: false, parse | faults } keeps the last good spec

<style>{editorStyles}</style>
<SpecEditorView editor={editor} generate describe />`;

/** The form of the spec being edited, made anew when the spec changes. */
function Preview({ spec }: { spec: Parameters<typeof useForm>[0] }) {
  return <FormView form={useForm(spec)} renderers={htmlRenderers} />;
}

function EditorDemo() {
  const editor = useSpecEditor({ spec: teamSpec });
  const { spec, version } = useSpecEditorState(editor);
  return (
    <div className="aria-demo">
      <figure>
        <figcaption>examples/editor</figcaption>
        <div className="card form-card">
          <SpecEditorView editor={editor} />
        </div>
      </figure>
      <figure>
        <figcaption>the form of editor.spec</figcaption>
        <div className="card form-card">
          <Preview key={version} spec={spec} />
        </div>
      </figure>
    </div>
  );
}

const TOC = [
  ['html', 'Plain HTML'],
  ['dialkit', 'DialKit'],
  ['react-aria', 'React Aria'],
  ['shadcn', 'shadcn/ui'],
  ['editor', 'Editing a spec'],
] as const;

function App() {
  return (
    <>
      <style>{htmlStyles}</style>
      <style>{editorStyles}</style>
      <Nav current="examples.html" />
      <Page toc={TOC}>
        <header className="hero models-hero" id="top">
          <div className="hero-copy">
            <p className="eyebrow">Examples · renderers</p>
            <h1>
              One spec,
              <br />
              <span className="accent-text">drawn however you like.</span>
            </h1>
            <p className="lede">
              fieldspec decides what a form holds and does; how it looks is yours. <code>FormView</code> asks a renderer set to draw each
              element, and these four sets, in <a href={`${REPO}/tree/main/examples/renderers`}>examples/renderers</a>, are there to copy
              into your app and make your own.
            </p>
          </div>
        </header>
        <section className="section" id="html">
          <Heading kicker="Plain HTML" title="Inputs, fieldsets and a little CSS">
            The HTML set draws with the browser's own elements, styled by <code>htmlStyles</code>. The members are an accordion: each
            section is headed by its member's name (<code>namedBy</code>) and moves by dragging its handle, or with the arrow keys. A
            member's role offers the roles listed below it as you type (<code>suggestions</code>), and a link's key is renamed in place.
          </Heading>
          <HtmlDemo />
          <Code code={teamSource} label="team.tsx" className="dial-code" />
        </section>
        <section className="section" id="dialkit">
          <Heading kicker="With DialKit" title="The same form, in DialKit's controls">
            The DialKit set draws a form with <a href="https://github.com/joshpuckett/dialkit">DialKit</a>'s sliders, toggles, selects,
            colour pickers and folders, while fieldspec keeps the values, conditions and checks. Lists and other shapes DialKit has no
            control for keep the HTML set's, inside a folder. Both views below are one form; edit either.
          </Heading>
          <DialKitDemo />
          <Code code={cardSource} label="card.tsx" className="dial-code" />
        </section>
        <section className="section" id="react-aria">
          <Heading kicker="With React Aria" title="Accessible controls, from the same spec">
            The React Aria set draws a form with <a href="https://react-spectrum.adobe.com/react-aria/">React Aria Components</a>: number
            fields with steppers, a date picker with a calendar, radio and toggle-button groups, checkbox groups, colour fields with
            swatches, and a combobox for the city's suggestions. Each control carries its own label, help and errors, wired the way React
            Aria wires them; what it has no control for, like the speakers' accordion, comes from the HTML set. Pick "Online" to see the
            city give way to a stream link.
          </Heading>
          <ReactAriaDemo />
          <Code code={meetupSource} label="meetup.tsx" className="dial-code" />
        </section>
        <section className="section" id="shadcn">
          <Heading kicker="With shadcn/ui" title="Your components, drawing the spec">
            The shadcn set draws every element with <a href="https://ui.shadcn.com">shadcn/ui</a>'s components on Base UI, the ones you keep
            in <code>components/ui</code>: <code>Field</code> for labels, help and errors, input groups for units, a select, radio and
            toggle groups, a slider, a calendar in a popover, a combobox for the framework's suggestions, an accordion for the domains, and
            a collapsible for the advanced settings. It has no stylesheet of its own: Tailwind and your theme style it, so it looks like the
            rest of your app. Clear the project's name, or give it a capital, to see the field's error.
          </Heading>
          <ShadcnDemo />
          <Code code={deploySource} label="deploy.tsx" className="dial-code" />
        </section>
        <section className="section" id="editor">
          <Heading kicker="Editing a spec" title="The spec itself, edited like a form">
            <code>createSpecEditor</code> is the form's counterpart for the spec: it holds the spec while its fields are added, renamed,
            moved and given other kinds, at any depth, and takes an edit only when the checker finds no errors in what it makes. The fields,
            the JSON and the description are three ways into one state. This view, in{' '}
            <a href={`${REPO}/blob/main/examples/editor.tsx`}>examples/editor.tsx</a>, draws it with plain elements; the form beside it is
            the spec as it stands. Rename a member's <code>name</code> and the list's <code>namedBy</code> follows. Under a field's{' '}
            <em>More</em>, its conditions are rules: a field, an operator, a value.
          </Heading>
          <EditorDemo />
          <Code code={editorSource} label="editor.tsx" className="dial-code" />
        </section>
      </Page>
      <Footer>Every form on this page is drawn by FormView with the example renderers.</Footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
