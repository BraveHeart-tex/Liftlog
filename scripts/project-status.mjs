import { execFileSync } from 'node:child_process';

// The LiftLog GitHub Project, shared by create-issue.mjs, start-issue.mjs and
// finish-issue.mjs. One configured Project: fields and options are fetched by name, an
// issue's item is looked up by number inside the Project, and every field write is read
// back from the exact item ID.
export const PROJECT = { owner: 'BraveHeart-tex', number: 4 };

export const REPO = 'BraveHeart-tex/Liftlog';
const SCOPE_HINT =
  'Run `gh auth refresh -s project` to grant the project scope.';

export function run(command, args) {
  try {
    return execFileSync(command, args, {
      encoding: 'utf8',
      maxBuffer: 64 << 20,
      stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch (error) {
    const stderr = String(error.stderr ?? error.message).trim();
    const scope = /scope/i.test(stderr) ? `\n${SCOPE_HINT}` : '';

    throw new Error(
      `${command} ${args.slice(0, 2).join(' ')} failed: ${stderr}${scope}`
    );
  }
}

const graphql = (query, variables) =>
  JSON.parse(
    run('gh', [
      ...['api', 'graphql', '-f', `query=${query}`],
      ...Object.entries(variables).flatMap(([key, value]) => [
        typeof value === 'number' ? '-F' : '-f',
        `${key}=${value}`
      ])
    ])
  ).data;

const SELECT =
  '... on ProjectV2SingleSelectField { id name options { id name } }';
const FIELD_VALUES =
  'fieldValues(first: 50) { nodes { ... on ProjectV2ItemFieldSingleSelectValue { name field { ... on ProjectV2SingleSelectField { name } } } } }';
const CONTENT =
  'content { ... on Issue { number url repository { nameWithOwner } } }';
const PROJECT_LABEL = `${PROJECT.owner} Project ${PROJECT.number}`;

const sameRepo = content =>
  content?.repository?.nameWithOwner?.toLowerCase() === REPO.toLowerCase();

const fieldMap = item =>
  Object.fromEntries(
    (item.fieldValues?.nodes ?? [])
      .filter(value => value.field?.name)
      .map(value => [value.field.name, value.name])
  );

// The Project's ID with its Status and Priority fields.
export function readProject() {
  const project = graphql(
    `query($owner: String!, $number: Int!) { user(login: $owner) { projectV2(number: $number) { id status: field(name: "Status") { ${SELECT} } priority: field(name: "Priority") { ${SELECT} } } } }`,
    { owner: PROJECT.owner, number: PROJECT.number }
  ).user?.projectV2;

  if (!project) {
    throw new Error(`${PROJECT_LABEL} not found.\n${SCOPE_HINT}`);
  }

  return {
    id: project.id,
    fields: { Status: project.status, Priority: project.priority }
  };
}

// Resolves { Status: 'Done', ... } to field and option IDs, refusing an unknown option
// before any write.
export function selections(project, values) {
  return Object.entries(values)
    .filter(([, value]) => value)
    .map(([name, value]) => {
      const field = project.fields[name];
      const option = field?.options?.find(o => o.name === value);

      if (!option) {
        throw new Error(
          `${PROJECT_LABEL} has no ${name} option named ${value}.`
        );
      }

      return { name, value, field: field.id, option: option.id };
    });
}

// The issue's Project item as { id, url, fields }, or null when the issue is not in the
// Project. Searches inside the Project for the one number, then checks the repository.
export function findItem(number) {
  const items = graphql(
    `query($owner: String!, $number: Int!, $filter: String!) { user(login: $owner) { projectV2(number: $number) { items(first: 20, query: $filter) { nodes { id ${CONTENT} ${FIELD_VALUES} } } } } }`,
    {
      owner: PROJECT.owner,
      number: PROJECT.number,
      filter: `repo:${REPO} #${number}`
    }
  ).user?.projectV2?.items?.nodes;

  if (!items) {
    throw new Error(`${PROJECT_LABEL} not found.\n${SCOPE_HINT}`);
  }

  const matches = items.filter(item => item.content?.number === number);
  const item = matches.find(match => sameRepo(match.content));

  if (matches.length && !item) {
    throw new Error(
      `${PROJECT_LABEL} item #${number} belongs to ${matches[0].content.repository?.nameWithOwner}, not ${REPO}.`
    );
  }

  return item
    ? { id: item.id, url: item.content.url, fields: fieldMap(item) }
    : null;
}

// Adds the issue to the Project and returns its item ID. When automation added it first,
// continues with that item.
export function addItem(issue) {
  try {
    return JSON.parse(
      run('gh', [
        ...['project', 'item-add', String(PROJECT.number)],
        ...['--owner', PROJECT.owner, '--url', issue.url, '--format', 'json']
      ])
    ).id;
  } catch (error) {
    const item = /Content already exists/.test(error.message)
      ? findItem(issue.number)
      : null;

    if (!item) {
      throw error;
    }

    return item.id;
  }
}

// The single-select fields saved on the exact item, refusing an item outside the Project
// or the repository.
export function readItemFields(project, itemId) {
  const item = graphql(
    `query($id: ID!) { node(id: $id) { ... on ProjectV2Item { project { id } ${CONTENT} ${FIELD_VALUES} } } }`,
    { id: itemId }
  ).node;

  if (item?.project?.id !== project.id || !sameRepo(item.content)) {
    throw new Error(
      `Read-back: ${itemId} is not a ${REPO} item in ${PROJECT_LABEL}.`
    );
  }

  return fieldMap(item);
}

// Writes each selection on the item, then reads every one back from the item ID.
export function writeFields(project, itemId, chosen) {
  for (const selection of chosen) {
    run('gh', [
      ...['project', 'item-edit', '--id', itemId, '--project-id', project.id],
      ...['--field-id', selection.field],
      ...['--single-select-option-id', selection.option]
    ]);
  }

  const saved = readItemFields(project, itemId);

  for (const { name, value } of chosen) {
    if (saved[name] !== value) {
      throw new Error(
        `Read-back mismatch: Project ${name} is ${saved[name] ?? 'unset'}, expected ${value}.`
      );
    }
  }

  return saved;
}

// Sets the issue's Status, adding the issue to the Project first, and returns the saved
// fields.
export function setStatus(issue, optionName) {
  const project = readProject();
  const chosen = selections(project, { Status: optionName });
  const itemId = findItem(issue.number)?.id ?? addItem(issue);

  return writeFields(project, itemId, chosen);
}
