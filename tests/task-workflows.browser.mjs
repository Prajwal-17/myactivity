import assert from 'node:assert/strict';

export async function checkTaskWorkflows({
  fixture,
  openEditor,
  geometry,
  output,
  png,
}) {
  for (const width of [1440, 390]) {
    const { page, state, errors, context } = await fixture(width, 900);
    const row = page.locator('[data-task-id="review"]');
    const complete = page.getByRole('checkbox', {
      name: 'Complete task: Review task details',
      exact: true,
    });
    await complete.click();
    const toggle = page.locator('.completed-toggle');
    await toggle.click();
    await row.locator('.task-completion').waitFor();
    const time = row.locator('time');
    const savedTime = '2026-09-25T10:00:00.000Z';
    assert.equal(
      state.tasks.find((task) => task.id === 'review').completedAt,
      savedTime,
    );
    assert.equal(await time.getAttribute('datetime'), savedTime);
    assert.match(await time.textContent(), /25 Sept 2026, 3:30 pm IST/);
    const reveal = row.getByRole('button', {
      name: 'Completion time for Review task details',
      exact: true,
    });
    for (const theme of ['Light', 'Dark']) {
      const switchLabel =
        theme === 'Light' ? 'Switch to light theme' : 'Switch to dark theme';
      const switcher = page.getByRole('button', {
        name: switchLabel,
        exact: true,
      });
      if (await switcher.count()) await switcher.click();
      if (width > 760) {
        await page.mouse.move(0, 0);
        await page.locator('.theme-control').focus();
        await page.waitForTimeout(180);
        assert.equal(
          await row
            .locator('.task-completion')
            .evaluate((el) => getComputedStyle(el).opacity),
          '0',
        );
        const before = await row.boundingBox();
        await row.hover();
        await page.waitForTimeout(180);
        assert.equal(
          await row
            .locator('.task-completion')
            .evaluate((el) => getComputedStyle(el).opacity),
          '1',
        );
        assert.equal(
          (await row.boundingBox()).height,
          before.height,
          'Hover should not shift the task list',
        );
        await page.screenshot({
          path: `${output}/${width}-completion-hover-${theme.toLowerCase()}.png`,
        });
        await page.mouse.move(0, 0);
        await row.locator('.task-main').focus();
        await page.waitForTimeout(180);
        assert.equal(
          await row
            .locator('.task-completion')
            .evaluate((el) => getComputedStyle(el).opacity),
          '1',
          'Keyboard focus should reveal completion time',
        );
      } else {
        assert.equal(await time.isVisible(), false);
        await reveal.tap();
        assert.equal(await reveal.getAttribute('aria-expanded'), 'true');
        assert.equal(await time.isVisible(), true);
        assert.equal(await page.locator('.task-editor-form').count(), 0);
        await page.screenshot({
          path: `${output}/${width}-completion-expanded-${theme.toLowerCase()}.png`,
        });
        await reveal.tap();
        assert.equal(await time.isVisible(), false);
      }
      await page.screenshot({
        path: `${output}/${width}-completion-${theme.toLowerCase()}.png`,
      });
    }
    await page.reload();
    await toggle.click();
    assert.equal(
      await time.getAttribute('datetime'),
      savedTime,
      'Completion time should survive reload',
    );
    const reopen = row.getByRole('checkbox', {
      name: 'Reopen task: Review task details',
      exact: true,
    });
    state.failNext = true;
    await reopen.click();
    await page
      .getByText('Test save failed. Try again.', { exact: true })
      .waitFor();
    await toggle.click();
    assert.equal(
      await time.getAttribute('datetime'),
      savedTime,
      'Failed reopening should retain the saved completion time',
    );
    await reopen.click();
    await complete.waitFor();
    assert.equal(
      state.tasks.find((task) => task.id === 'review').completedAt,
      null,
    );
    assert.equal(await row.locator('.task-completion').count(), 0);
    await page.clock.setFixedTime(new Date('2026-09-26T00:30:00Z'));
    await complete.click();
    await toggle.click();
    assert.equal(
      await time.getAttribute('datetime'),
      '2026-09-26T00:30:00.000Z',
      'Completing again should show the new completion time',
    );
    await page.getByRole('button', { name: 'Week 39', exact: true }).click();
    await page
      .getByRole('button', { name: 'Weekly plan', exact: true })
      .click();
    await page
      .getByRole('heading', {
        name: 'Week 39 · Sep 21 – 27',
        exact: true,
      })
      .waitFor();
    assert.equal(
      await page
        .getByText('Set the outcome and guardrails for this week.', {
          exact: true,
        })
        .count(),
      0,
    );
    const plan = page.getByRole('textbox', {
      name: 'Weekly plan text',
      exact: true,
    });
    await plan.fill('# Ship the release\n\n- Keep scope tight');
    await page
      .getByRole('button', { name: 'Preview weekly plan', exact: true })
      .click();
    await plan.waitFor({ state: 'hidden' });
    await page
      .getByRole('heading', { name: 'Ship the release', exact: true })
      .waitFor();
    await page.screenshot({
      path: `${output}/${width}-weekly-note-preview.png`,
    });
    await page.getByRole('button', { name: 'Save plan', exact: true }).click();
    await page
      .getByRole('button', { name: 'Weekly review', exact: true })
      .click();
    const review = page.getByRole('textbox', {
      name: 'Weekly review text',
      exact: true,
    });
    await review.fill('## Review\n\n- The scope stayed focused');
    await page
      .getByRole('button', { name: 'Preview weekly review', exact: true })
      .click();
    await review.waitFor({ state: 'hidden' });
    await page.getByRole('heading', { name: 'Review', exact: true }).waitFor();
    await page
      .getByRole('button', { name: 'Save review', exact: true })
      .click();
    assert.equal(
      state.weeklyNotes['2026-09-21'].plan,
      '# Ship the release\n\n- Keep scope tight',
    );
    assert.equal(
      state.weeklyNotes['2026-09-21'].review,
      '## Review\n\n- The scope stayed focused',
    );
    await page.screenshot({
      path: `${output}/${width}-weekly-notes.png`,
    });
    assert.deepEqual(
      errors.filter((error) => !error.includes('status of 500')),
      [],
    );
    console.log(
      `PASS completion ${width}px: hover/focus or touch reveal in both themes, reload, failed reopen, fresh timestamp`,
    );
    await context.close();
  }
  // 1536 × 718 approximates the CSS viewport in the reported 125%-zoom screenshot.
  // Also check a short window, where neither side of the trigger fits a full calendar.
  for (const [width, height] of [
    [1536, 718],
    [1024, 600],
    [800, 450],
  ]) {
    const { page, state, errors, context } = await fixture(width, height, {
      leadingTasks: height > 500 ? 4 : 1,
    });
    const row = page.locator('[data-task-id="review"]');
    await row.hover();
    await page
      .getByRole('button', {
        name: 'Reschedule Review task details',
        exact: true,
      })
      .click();
    const popup = page.getByRole('dialog', {
      name: 'Schedule Review task details',
      exact: true,
    });
    await popup.waitFor();
    await page.waitForTimeout(250);
    const bounds = await popup.boundingBox();
    const save = popup.getByRole('button', { name: 'Save', exact: true });
    const saveBounds = await save.boundingBox();
    assert(
      bounds.y >= 0 && bounds.y + bounds.height <= height + 1,
      'Schedule exceeds viewport',
    );
    assert(
      saveBounds.y >= 0 && saveBounds.y + saveBounds.height <= height,
      'Save is offscreen',
    );
    await popup.getByRole('button', { name: /Saturday, September 26/ }).click();
    await popup.getByRole('combobox', { name: 'Hour', exact: true }).click();
    await page.getByRole('option', { name: '7', exact: true }).click();
    await popup
      .getByRole('combobox', { name: 'AM or PM', exact: true })
      .click();
    await page.getByRole('option', { name: 'AM', exact: true }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${output}/${width}-schedule.png` });
    state.failNext = true;
    await save.click();
    await page
      .getByText('Test save failed. Try again.', { exact: true })
      .waitFor();
    await popup.waitFor({ state: 'hidden' });
    assert.equal(state.tasks.find((t) => t.id === 'review').date, '2026-09-25');
    const retried = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/tasks/review') &&
        response.request().method() === 'PATCH',
    );
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await retried;
    assert.equal(state.tasks.find((t) => t.id === 'review').date, '2026-09-26');
    assert.equal(state.tasks.find((t) => t.id === 'review').time, '07:30');
    await page.reload();
    await row.waitFor();
    assert.match(
      await row.locator('.task-date').innerText(),
      /26 Sat · 7:30 AM/,
    );
    await row.hover();
    await page
      .getByRole('button', {
        name: 'Reschedule Review task details',
        exact: true,
      })
      .click();
    await popup.getByRole('button', { name: 'None', exact: true }).click();
    await save.click();
    await popup.waitFor({ state: 'hidden' });
    assert.equal(state.tasks.find((t) => t.id === 'review').date, null);
    assert.equal(state.tasks.find((t) => t.id === 'review').time, null);
    assert.deepEqual(
      errors.filter((e) => !e.includes('status of 500')),
      [],
    );
    console.log(
      `PASS scheduling ${width} × ${height}: visible Save, calendar scroll, AM/PM, failure/retry, reload, remove date`,
    );
    await context.close();
  }

  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const { page, state, errors, context } = await fixture(width, height);
    await openEditor(page);
    const fileInput = page.getByLabel('Choose task attachments', {
      exact: true,
    });
    await fileInput.setInputFiles({
      name: 'sample.png',
      mimeType: 'image/png',
      buffer: png,
    });
    const preview = page.getByRole('button', {
      name: 'View sample.png',
      exact: true,
    });
    await preview.waitFor();
    await preview.click();
    await page
      .getByRole('button', { name: 'Close image', exact: true })
      .click();
    const download = page.waitForEvent('download');
    await page
      .getByRole('link', { name: 'Download sample.png', exact: true })
      .click();
    assert.equal((await download).suggestedFilename(), 'sample.png');
    await page
      .getByRole('button', { name: 'Delete sample.png', exact: true })
      .click();
    assert.equal(state.attachments.length, 1, 'Delete must await confirmation');
    await page.getByRole('button', { name: 'Keep file', exact: true }).click();
    assert.equal(state.attachments.length, 1);
    await page
      .getByRole('button', { name: 'Delete sample.png', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Delete attachment', exact: true })
      .click();
    await preview.waitFor({ state: 'hidden' });
    assert.equal(state.attachments.length, 0);
    await page.getByRole('button', { name: 'Task date', exact: true }).click();
    await page
      .getByRole('dialog', { name: 'Choose date', exact: true })
      .getByRole('button', { name: /Saturday, September 26/ })
      .click();
    await page
      .getByRole('button', { name: 'Task time: 5:30 PM', exact: true })
      .click();
    await page.getByRole('combobox', { name: 'Hour', exact: true }).click();
    await page.getByRole('option', { name: '12', exact: true }).click();
    await page.getByRole('combobox', { name: 'AM or PM', exact: true }).click();
    await page.getByRole('option', { name: 'AM', exact: true }).click();
    await page.getByRole('listbox').waitFor({ state: 'hidden' });
    await page.keyboard.press('Escape');
    await page
      .getByRole('dialog', { name: 'Choose a 12-hour task time', exact: true })
      .waitFor({ state: 'hidden' });
    await geometry(page, width, height);
    state.failNext = true;
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await page
      .getByText('Test save failed. Try again.', { exact: true })
      .waitFor();
    assert(
      await page.locator('.task-editor-form').isVisible(),
      'A failed editor save must retain the draft',
    );
    assert.equal(state.tasks.find((t) => t.id === 'review').time, '17:30');
    await page
      .getByRole('button', { name: 'Save changes', exact: true })
      .click();
    await page.locator('.task-editor-form').waitFor({ state: 'hidden' });
    assert.equal(state.tasks.find((t) => t.id === 'review').time, '00:30');
    assert.equal(state.tasks.find((t) => t.id === 'review').date, '2026-09-26');
    await page.keyboard.press('Alt+1');
    const row = page.locator('[data-task-id="review"]');
    if (width > 760) {
      await row.hover();
      await page
        .getByRole('button', {
          name: 'Add subtask to Review task details',
          exact: true,
        })
        .click();
    } else {
      await page
        .getByRole('button', {
          name: 'Task actions: Review task details',
          exact: true,
        })
        .click();
      await page
        .getByRole('menuitem', { name: 'Add subtask', exact: true })
        .click();
    }
    const quick = page.getByRole('textbox', {
      name: 'New subtask for Review task details',
      exact: true,
    });
    await quick.fill('A quick step');
    await quick.press('Enter');
    const child = page.getByRole('button', {
      name: 'Reorder subtask: A quick step',
      exact: true,
    });
    await child.waitFor();
    assert(
      !(await page.locator('.task-editor-form').count()),
      'Quick add should not open editor',
    );
    assert.notEqual(
      await row
        .locator('.task-main')
        .evaluate((el) => getComputedStyle(el).cursor),
      'grab',
    );
    await child.hover();
    await page
      .getByRole('button', {
        name: 'Delete subtask: A quick step',
        exact: true,
      })
      .click();
    await child.waitFor({ state: 'hidden' });
    assert(!state.tasks.some((t) => t.title === 'A quick step'));
    assert.deepEqual(
      errors.filter((e) => !e.includes('status of 500')),
      [],
    );
    console.log(
      `PASS workflows ${width} × ${height}: image preview/download/delete confirmation, date/time, inline subtask add/delete`,
    );
    await context.close();
  }
  const { page, context } = await fixture(390, 844, { signedOut: true });
  await page
    .getByRole('button', { name: 'Continue with Google' })
    .first()
    .waitFor();
  assert.equal(
    await page.getByText('Loading workspace', { exact: true }).count(),
    0,
  );
  assert.equal(await page.locator('[data-task-id]').count(), 0);
  console.log('PASS signed-out state: no workspace or workspace skeleton');
  await context.close();
}
