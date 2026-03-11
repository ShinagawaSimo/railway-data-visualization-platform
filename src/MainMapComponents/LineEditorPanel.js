import './LineEditorPanel.css';
import React, { useEffect, useMemo, useState } from 'react';

const buildEditableTagRows = (tags) => (
  tags.map((tag) => ({
    rowId: `${tag.k}-${tag.v}-${Math.random().toString(16).slice(2)}`,
    currentKey: tag.k,
    currentValue: tag.v,
    savedKey: tag.k,
    savedValue: tag.v,
    isDraft: false,
  }))
);

const LineEditorPanel = ({
  feature,
  position,
  onClose,
  onSaveTag,
  onDeleteTag,
  onAddTag,
}) => {
  const [editableTagRows, setEditableTagRows] = useState([]);

  useEffect(() => {
    if (feature) {
      setEditableTagRows(buildEditableTagRows(feature.tags || []));
    }
  }, [feature]);

  const panelStyle = useMemo(() => ({
    left: position?.x ?? 0,
    top: position?.y ?? 0,
  }), [position]);

  if (!feature) {
    return null;
  }

  const updateEditableRow = (rowId, field, value) => {
    setEditableTagRows((prev) => prev.map((row) => (
      row.rowId === rowId ? { ...row, [field]: value } : row
    )));
  };

  const saveTag = (row) => {
    if (row.isDraft) {
      onAddTag({
        file: feature.file,
        wayId: feature.wayId,
        key: row.currentKey.trim(),
        value: row.currentValue,
      });
    } else {
      onSaveTag({
        file: feature.file,
        wayId: feature.wayId,
        prevKey: row.savedKey,
        nextKey: row.currentKey,
        nextValue: row.currentValue,
      });
    }
    setEditableTagRows((prev) => prev.map((item) => (
      item.rowId === row.rowId
        ? {
          ...item,
          savedKey: row.currentKey,
          savedValue: row.currentValue,
          isDraft: false,
        }
        : item
    )));
  };

  const deleteTag = (row) => {
    if (!row.isDraft) {
      onDeleteTag({
        file: feature.file,
        wayId: feature.wayId,
        key: row.savedKey,
      });
    }
    setEditableTagRows((prev) => prev.filter((item) => item.rowId !== row.rowId));
  };

  const handleAdd = () => {
    const hasDraftRow = editableTagRows.some((row) => row.isDraft);
    if (hasDraftRow) {
      return;
    }
    setEditableTagRows((prev) => prev.concat({
      rowId: `draft-${Math.random().toString(16).slice(2)}`,
      currentKey: '',
      currentValue: '',
      savedKey: '',
      savedValue: '',
      isDraft: true,
    }));
  };

  return (
    <div className="line-editor-panel" style={panelStyle}>
      <div className="line-editor-header">
        <div className="line-editor-title">线路标签</div>
        <button type="button" className="line-editor-close" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="line-editor-body">
        <table className="line-editor-table">
          <thead>
            <tr>
              <th>Key</th>
              <th>Value</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {editableTagRows.map((row) => {
              const isDirty = row.currentKey !== row.savedKey || row.currentValue !== row.savedValue;
              const canSave = row.currentKey.trim() && row.currentValue.trim();
              return (
                <tr key={row.rowId}>
                  <td>
                    <input
                      placeholder={row.isDraft ? '新标签名' : ''}
                      value={row.currentKey}
                      onChange={(event) => updateEditableRow(row.rowId, 'currentKey', event.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      placeholder={row.isDraft ? '新标签值' : ''}
                      value={row.currentValue}
                      onChange={(event) => updateEditableRow(row.rowId, 'currentValue', event.target.value)}
                    />
                  </td>
                  <td className="line-editor-actions">
                    {(!row.isDraft || canSave) && (
                      <button
                        type="button"
                        className="line-editor-save"
                        disabled={!canSave || (!row.isDraft && !isDirty)}
                        onClick={() => saveTag(row)}
                      >
                        保存
                      </button>
                    )}
                    <button
                      type="button"
                      className="line-editor-delete"
                      onClick={() => deleteTag(row)}
                    >
                      删除
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="line-editor-add">
          <button type="button" onClick={handleAdd}>
            新增标签
          </button>
        </div>
      </div>
    </div>
  );
};

export default LineEditorPanel;
