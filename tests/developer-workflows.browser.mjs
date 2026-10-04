import assert from 'node:assert/strict';

export async function checkDeveloperWorkflows({ fixture, openEditor, output }) {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ]) {
    const { page, state, errors, context } = await fixture(width, height);
    const navigation = page.getByRole('navigation', {
      name: width <= 760 ? 'Mobile navigation' : 'Task lists',
      exact: true,
    });
    await navigation.getByRole('button', { name: /^Today/ }).click();
    await page.getByRole('button', { name: 'Set goal', exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Weekly goal', exact: true })
      .fill('Ship agent handoff');
    await page.getByRole('button', { name: 'Save goal', exact: true }).click();
    await page.getByText('Ship agent handoff', { exact: true }).waitFor();
    assert.equal(state.goals.length, 1);
    await openEditor(page);
    await page
      .getByRole('checkbox', { name: 'For AI agent', exact: true })
      .check();
    await page
      .getByRole('combobox', { name: 'Weekly goal', exact: true })
      .selectOption('2026-09-21');
    await page
      .getByRole('textbox', { name: 'New subtask', exact: true })
      .fill('Write migration');
    await page
      .getByRole('textbox', { name: 'New subtask', exact: true })
      .press('Enter');
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    await page.getByText('AI agent', { exact: true }).waitFor();
    assert.equal(
      state.tasks.find((task) => task.id === 'review').aiAgent,
      true,
    );
    assert.equal(
      state.tasks.find((task) => task.id === 'review').goalWeek,
      '2026-09-21',
    );
    await page.reload();
    await navigation.getByRole('button', { name: /^Today/ }).click();
    await page.getByText('Ship agent handoff', { exact: true }).waitFor();
    await page.getByText(/0 of 1 linked tasks complete/).waitFor();
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page
      .getByRole('button', {
        name: 'Copy task list with subtasks',
        exact: true,
      })
      .click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert(
      copied.includes('Review task details [AI agent]'),
      'Clipboard lost AI intent',
    );
    assert(
      copied.includes('  - [ ] Write migration'),
      'Clipboard lost the subtask hierarchy',
    );
    if (width > 760) {
      state.tasks.push({
        ...state.tasks.find((task) => task.id === 'review'),
        id: 'earlier',
        title: 'Earlier week task',
        date: '2026-09-21',
        goalWeek: null,
      });
      await page.reload();
      await navigation.getByRole('button', { name: /^Week/ }).click();
      await page
        .getByRole('button', { name: 'Board view', exact: true })
        .click();
      await page
        .getByRole('button', {
          name: 'Copy task list with subtasks',
          exact: true,
        })
        .click();
      const boardCopy = await page.evaluate(() =>
        navigator.clipboard.readText(),
      );
      assert(
        boardCopy.includes('Earlier week task'),
        'Week board copy omitted another visible day',
      );
      assert(
        boardCopy.includes('Review task details'),
        'Week board copy omitted the selected day',
      );
      await navigation.getByRole('button', { name: /^Today/ }).click();
    }
    // Duplicate the saved task with all child context; root and children become fresh work.
    await openEditor(page);
    await page
      .getByRole('button', { name: 'Duplicate task', exact: true })
      .click();
    const duplicate = page.getByRole('dialog', {
      name: 'Duplicate with subtasks',
      exact: true,
    });
    await duplicate
      .getByRole('button', { name: 'Duplicate', exact: true })
      .click();
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    const copy = state.tasks.find((task) => task.id === 'copy-review');
    assert.equal(copy.completedAt, null);
    assert.equal(copy.date, null);
    assert.equal(
      state.tasks.filter((task) => task.parentId === copy.id).length,
      1,
    );
    assert.equal(
      state.tasks.find((task) => task.id === 'review').date,
      '2026-09-25',
    );
    // Preserve original in history and restore it without losing its subtask.
    await openEditor(page);
    await page.getByRole('button', { name: 'Won’t do', exact: true }).click();
    const cancel = page.getByRole('dialog', {
      name: 'Mark as won’t do',
      exact: true,
    });
    await cancel
      .getByLabel('Reason (optional)', { exact: true })
      .fill('Superseded by the new approach');
    await cancel.getByRole('button', { name: 'Won’t do', exact: true }).click();
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    assert.equal(
      state.tasks.find((task) => task.id === 'review').cancellationReason,
      'Superseded by the new approach',
    );
    assert.equal(
      await page
        .getByRole('button', { name: 'Task: Review task details', exact: true })
        .count(),
      0,
    );
    await page.reload();
    await page
      .getByRole('button', { name: 'Won’t do history', exact: true })
      .click();
    const history = page.getByRole('dialog', {
      name: 'Won’t do history',
      exact: true,
    });
    await history
      .getByText('Superseded by the new approach', { exact: true })
      .waitFor();
    await history.getByRole('button', { name: 'Restore', exact: true }).click();
    await history
      .getByText('Tasks you decide not to do will be preserved here.', {
        exact: true,
      })
      .waitFor();
    assert.equal(
      state.tasks.find((task) => task.id === 'review').cancelledAt,
      null,
    );
    assert.equal(
      state.tasks.filter((task) => task.parentId === 'review').length,
      1,
    );
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: 'Task: Review task details', exact: true })
      .waitFor();
    // The desktop row menu now exposes the agent toggle too.
    const row = page.locator('[data-task-id="review"]');
    await row.hover();
    await row
      .getByRole('button', {
        name: 'Task actions: Review task details',
        exact: true,
      })
      .click();
    await page
      .getByRole('menuitem', { name: 'Do myself', exact: true })
      .click();
    await page.waitForFunction(
      () =>
        !document
          .querySelector('[data-task-id="review"]')
          ?.textContent.includes('AI agent'),
    );
    assert.equal(
      state.tasks.find((task) => task.id === 'review').aiAgent,
      false,
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    assert.equal(
      overflow,
      false,
      'Developer planning controls overflow the viewport',
    );
    assert.deepEqual(errors, []);
    await page.screenshot({
      path: `${output}/${width}-developer-planning.png`,
    });
    console.log(
      `PASS developer planning ${width} × ${height}: weekly goal, AI marker, duplicate tree, cancellation/history/restore, reload`,
    );
    await context.close();
  }
}
