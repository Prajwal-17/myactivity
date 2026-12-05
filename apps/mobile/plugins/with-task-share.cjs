const {
  withAndroidManifest,
  withMainApplication,
  withDangerousMod,
} = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

module.exports = function withTaskShare(config) {
  config = withAndroidManifest(config, (value) => {
    const app = value.modResults.manifest.application[0];
    app.provider ??= [];
    if (
      !app.provider.some(
        (provider) =>
          provider.$['android:authorities'] === '${applicationId}.taskshare',
      )
    ) {
      app.provider.push({
        $: {
          'android:name': 'com.myactivity.share.TaskShareFileProvider',
          'android:authorities': '${applicationId}.taskshare',
          'android:exported': 'false',
          'android:grantUriPermissions': 'true',
        },
        'meta-data': [
          {
            $: {
              'android:name': 'android.support.FILE_PROVIDER_PATHS',
              'android:resource': '@xml/task_share_paths',
            },
          },
        ],
      });
    }
    const provider = app.provider.find(
      (item) => item.$['android:authorities'] === '${applicationId}.taskshare',
    );
    provider.$['android:name'] = 'com.myactivity.share.TaskShareFileProvider';
    return value;
  });
  config = withMainApplication(config, (value) => {
    if (value.modResults.language !== 'kt')
      throw new Error('Task sharing requires a Kotlin MainApplication.');
    let source = value.modResults.contents;
    if (!source.includes('import com.myactivity.share.TaskSharePackage'))
      source = source.replace(
        /(package [^\n]+\n)/,
        '$1\nimport com.myactivity.share.TaskSharePackage\n',
      );
    if (!source.includes('add(TaskSharePackage())')) {
      const marker = /PackageList\(this\)\.packages\.apply\s*\{/;
      if (!marker.test(source))
        throw new Error('Could not register the task sharing package.');
      source = source.replace(
        marker,
        (match) => `${match}\n              add(TaskSharePackage())`,
      );
    }
    value.modResults.contents = source;
    return value;
  });
  return withDangerousMod(config, [
    'android',
    async (value) => {
      const root = value.modRequest.platformProjectRoot;
      const java = path.join(root, 'app/src/main/java/com/myactivity/share');
      const xml = path.join(root, 'app/src/main/res/xml');
      await fs.mkdir(java, { recursive: true });
      await fs.mkdir(xml, { recursive: true });
      await fs.copyFile(
        path.join(
          value.modRequest.projectRoot,
          'native/task-share/TaskSharePackage.kt',
        ),
        path.join(java, 'TaskSharePackage.kt'),
      );
      await fs.writeFile(
        path.join(xml, 'task_share_paths.xml'),
        '<paths xmlns:android="http://schemas.android.com/apk/res/android"><cache-path name="task_share" path="task-share/" /></paths>\n',
      );
      return value;
    },
  ]);
};
