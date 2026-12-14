# Windows UWF Manager for MeshCentral

MeshCentral plugin for Windows Unified Write Filter (UWF). It adds a UWF tab to Windows device pages and a group view in that tab for status collection and bulk operations.

## Features

- UWF availability and current/next-session filter state
- Overlay consumption, available space, and warning/critical thresholds
- Optional 30-second overlay refresh while the UWF page is open
- Enable or disable the filter on one device or selected devices in a device group
- Enter or leave UWF servicing mode (Maintenance Mode)
- Restart one or more devices after an explicit browser confirmation
- Per-device authorization checks and a separate `can_manage` plugin permission

Filter and servicing changes are staged by Windows and require a reboot to take effect. The plugin does not automatically restart devices after changing settings. UWF servicing mode is the Windows servicing workflow; after reboot it can run scheduled servicing and updates according to the endpoint's UWF configuration.

## Installation

Enable plugins in MeshCentral configuration and restart the server:

```json
{
  "settings": {
    "plugins": { "enabled": true }
  }
}
```

Then install this plugin from **My Server → Plugins** using the published `config.json` URL. Before publishing, update the repository URLs in `config.json` to this project's public repository.

For a local install, copy this directory to `<MeshCentral data path>/plugins/uwfmanager`, set `settings.plugins.list` to include `uwfmanager`, and restart MeshCentral:

```json
{
  "settings": {
    "plugins": {
      "enabled": true,
      "list": ["uwfmanager"]
    }
  }
}
```

## Requirements

- Windows Enterprise, Education, or IoT Enterprise endpoints with UWF available
- Mesh Agent running with permissions to manage UWF; `uwfmgr.exe` actions require administrator-level rights
- MeshCentral plugins enabled

Use MeshCentral's plugin permission dialog to grant `Manage UWF` only to users who should change protection or restart devices. Status access is separately controlled by `Access UWF Manager`.
