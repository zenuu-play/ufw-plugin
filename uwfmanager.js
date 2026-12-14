"use strict";

module.exports.uwfmanager = function (parent) {
    const obj = {};
    obj.parent = parent;
    obj.meshServer = parent.parent;
    obj.exports = ['onDeviceRefreshEnd'];
    obj.permissions = {
        can_access: { title: 'Access UWF Manager', desc: 'View UWF status and overlay data', default: 'allowed' },
        can_manage: { title: 'Manage UWF', desc: 'Change UWF filter and servicing mode, and restart devices', default: 'denied' }
    };
    if (typeof parent.registerPermissions === 'function') parent.registerPermissions('uwfmanager', obj.permissions);

    obj.onDeviceRefreshEnd = function () {
        if (typeof currentNode === 'undefined' || !currentNode || !currentNode.osdesc || currentNode.osdesc.toLowerCase().indexOf('windows') < 0) return;
        pluginHandler.registerPluginTab({ tabTitle: 'UWF', tabId: 'pluginUwfManager' });
        const nodeId = currentNode._id || currentNode.nodeid;
        QA('pluginUwfManager', '<iframe style="width:100%;height:780px;border:0" src="/pluginadmin.ashx?pin=uwfmanager&user=1&nodeid=' + encodeURIComponent(nodeId) + '"></iframe>');
    };

    obj.handleAdminReq = function (req, res, user) {
        if (req.query.user !== '1') return res.sendStatus(400);
        const nodeId = typeof req.query.nodeid === 'string' && /^node\/[A-Za-z0-9_./-]{1,240}$/.test(req.query.nodeid) ? req.query.nodeid : '';
        const groups = [];
        const db = obj.meshServer.db;
        db.GetAllType('mesh', function (err, meshes) {
            if (err) return res.sendStatus(500);
            db.GetAllType('node', function (nodeErr, nodes) {
                if (nodeErr) return res.sendStatus(500);
            (meshes || []).forEach(function (mesh) {
                if (obj.meshServer.webserver.IsMeshViewable(user, mesh._id)) {
                        const groupNodes = (nodes || []).filter(function (node) { return node.meshid === mesh._id && !node.deleted; }).map(function (node) {
                        return {
                            id: node._id,
                            name: node.name || node.host || node._id,
                            online: !!obj.meshServer.webserver.wsagents[node._id]
                        };
                    });
                    groups.push({ id: mesh._id, name: mesh.name || mesh._id, nodes: groupNodes });
                }
            });
            res.render(__dirname + '/views/uwf', {
                nodeId: JSON.stringify(nodeId),
                groups: JSON.stringify(groups)
            });
            });
        });
    };

    obj.serveraction = async function (command, myparent, grandparent) {
        if (!command || command.plugin !== 'uwfmanager') return;
        // Responses from Mesh Agents carry a session ID, but no user session object.
        if (command.pluginaction === 'result') {
            obj.reply(command.sessionid, {
                nodeid: command.nodeid || (myparent && (myparent.nodeid || myparent.dbNodeKey)),
                requestId: command.requestId,
                operation: command.operation,
                success: command.success,
                error: command.error,
                data: command.data
            });
            return;
        }
        const validActions = ['status', 'enable', 'disable', 'maintenanceEnable', 'maintenanceDisable', 'restart'];
        if (validActions.indexOf(command.pluginaction) < 0) return;
        const user = (myparent && (myparent.user || (myparent.ws && myparent.ws.user))) || (grandparent && grandparent.user);
        const sessionid = myparent && myparent.ws && myparent.ws.sessionId;
        if (!user || !sessionid) return;

        let nodeIds = Array.isArray(command.nodeids) ? command.nodeids : [command.nodeid];
        nodeIds = Array.from(new Set(nodeIds.filter(function (id) { return typeof id === 'string' && /^node\/[A-Za-z0-9_./-]{1,240}$/.test(id); }))).slice(0, 500);
        if (!nodeIds.length) return obj.reply(sessionid, { requestId: command.requestId, error: 'Не выбраны устройства.' });

        for (const nodeid of nodeIds) {
            try {
                const records = await new Promise(function (resolve, reject) {
                    obj.meshServer.db.Get(nodeid, function (err, docs) { if (err) reject(err); else resolve(docs || []); });
                });
                const node = records[0];
                if (!node || !node.meshid || !obj.meshServer.webserver.IsMeshViewable(user, node.meshid)) {
                    obj.reply(sessionid, { requestId: command.requestId, nodeid: nodeid, error: 'Нет доступа к устройству.' });
                    continue;
                }
                const access = await parent.getAccessPermissions('uwfmanager', user, { nodeid: nodeid });
                if (!access('can_access') || (command.pluginaction !== 'status' && !access('can_manage'))) {
                    obj.reply(sessionid, { requestId: command.requestId, nodeid: nodeid, error: 'Недостаточно прав.' });
                    continue;
                }
                const agent = obj.meshServer.webserver.wsagents[nodeid];
                if (!agent) {
                    obj.reply(sessionid, { requestId: command.requestId, nodeid: nodeid, error: 'Устройство не в сети.' });
                    continue;
                }
                agent.send(JSON.stringify({ action: 'plugin', plugin: 'uwfmanager', pluginaction: command.pluginaction, sessionid: sessionid, requestId: command.requestId }));
            } catch (e) {
                obj.reply(sessionid, { requestId: command.requestId, nodeid: nodeid, error: 'Ошибка проверки доступа.' });
            }
        }
    };

    obj.reply = function (sessionid, result) {
        const socket = obj.meshServer.webserver.wssessions2 && obj.meshServer.webserver.wssessions2[sessionid];
        if (!socket) return;
        result.action = 'plugin';
        result.plugin = 'uwfmanager';
        result.method = 'result';
        try { socket.send(JSON.stringify(result)); } catch (e) { }
    };

    return obj;
};
