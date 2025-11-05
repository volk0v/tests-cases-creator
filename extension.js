const vscode = require('vscode');
const fs = require('fs')

const TEST_CASES_PATH = 'tests/test_cases/';

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
	const disposable = vscode.commands.registerCommand('tests-cases-creator.createTestCase', function () {
		var inputBoxOptions = {
			title: "Write a name of test's case"
		};

		var inputBox = vscode.window.showInputBox(inputBoxOptions);

		inputBox.then((input) => {
			if (input == undefined) return;

			createTestCase(input);
		});
	});

	context.subscriptions.push(disposable);
}

function deactivate() { }

function createTestCase(input) {
	if (vscode.workspace.workspaceFolders == undefined) {
		vscode.window.showErrorMessage('Open a folder to create a test\'s case file!');
		return;
	}

	const wsPath = vscode.workspace.workspaceFolders[0].uri.fsPath;

	const directoryUri = vscode.Uri.file(wsPath + '/' + TEST_CASES_PATH + input + '/');

	if (fs.existsSync(directoryUri.path)) {
		editExistingCase(directoryUri)
		return;
	}

	vscode.workspace.fs.createDirectory(directoryUri);

	createInputAndExpectedFiles(directoryUri);

	vscode.window.showInformationMessage('Created a new test\'s case: ' + input);
}

function editExistingCase(directoryUri) {
	createInputAndExpectedFiles(directoryUri);
}

function createInputAndExpectedFiles(directoryUri) {
	var inputUri = vscode.Uri.parse(directoryUri + 'input.txt');
	var expectedUri = vscode.Uri.parse(directoryUri + 'expected.txt');

	var wsEdit = new vscode.WorkspaceEdit();
	wsEdit.createFile(inputUri, { ignoreIfExists: true });
	wsEdit.createFile(expectedUri, { ignoreIfExists: true });
	vscode.workspace.applyEdit(wsEdit);
}

module.exports = {
	activate,
	deactivate
}
