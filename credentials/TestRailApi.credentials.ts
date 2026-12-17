import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class TestRailApi implements ICredentialType {
	name = 'testRailApi';

	displayName = 'TestRail API';

	icon: Icon = { light: 'file:../icons/testrail.svg', dark: 'file:../icons/testrail.dark.svg' };

	documentationUrl = 'https://github.com/oskerine/n8n-nodes-testrail#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'TestRail URL',
			name: 'url',
			type: 'string',
			default: '',
			required: true,
			placeholder: 'e.g. https://example.testrail.io',
			description: 'Address of your TestRail Cloud or Server instance, without /index.php',
		},
		{
			displayName: 'Email',
			name: 'username',
			type: 'string',
			default: '',
			required: true,
			placeholder: 'e.g. nathan@example.com',
			description: 'Email address of the TestRail user',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Create one in TestRail under My Settings > API Keys (the API must be enabled under Administration > Site Settings > API). The user password also works but an API key is recommended.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			auth: {
				username: '={{$credentials.username}}',
				password: '={{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.url.replace(/\\/index\\.php.*$/, "").replace(/\\/+$/, "")}}',
			url: '/index.php?/api/v2/get_current_user',
			method: 'GET',
		},
	};
}
