import React from 'react';
import PageTitle from '../components/ui/PageTitle';
import CopyButton from '../components/CopyButton';
import { networkThemes } from '../config/networkThemes';

const FEATURES = [
  { title: 'Wallet authentication', text: 'No passwords. You sign a message, and your wallet is your identity.' },
  { title: 'Quick to read', text: 'Tasks are cached off-chain, so lists load without waiting for a block.' },
  { title: 'Several networks', text: 'The same contract is set up for Ethereum, Polygon, Arbitrum and Optimism testnets.' },
  { title: 'Verifiable', text: 'Every change is a transaction that anyone can look up and check.' },
];

const STACK = [
  { layer: 'Smart contracts', parts: 'Solidity 0.8.22, Hardhat, OpenZeppelin' },
  { layer: 'Backend', parts: 'Node.js, Express, MongoDB, ethers.js v6' },
  { layer: 'Frontend', parts: 'React, TypeScript, Vite, Tailwind CSS' },
  { layer: 'Networks', parts: 'Sepolia, Polygon Amoy, Arbitrum Sepolia, Optimism Sepolia' },
];

const STEPS = [
  'Connect your MetaMask wallet and sign in with it.',
  'Create a task. Your wallet asks you to approve it, and it is written to the blockchain.',
  'The backend listens for contract events and picks up the transaction.',
  'The task is cached in MongoDB so your list loads quickly.',
  'Complete, edit, delete or restore a task. Each one is another transaction.',
  'Your list updates once each change is confirmed.',
];

const DEPLOYMENTS = [
  { chainId: 31337, address: import.meta.env.VITE_CONTRACT_ADDRESS_31337 },
  { chainId: 11155111, address: import.meta.env.VITE_CONTRACT_ADDRESS_11155111 },
  { chainId: 80002, address: import.meta.env.VITE_CONTRACT_ADDRESS_80002 },
  { chainId: 421614, address: import.meta.env.VITE_CONTRACT_ADDRESS_421614 },
  { chainId: 11155420, address: import.meta.env.VITE_CONTRACT_ADDRESS_11155420 },
];

const About: React.FC = () => (
  <>
    <PageTitle title="About">
      A to-do list that lives on public blockchains, with an ordinary database behind it to keep it quick.
    </PageTitle>

    <div className="sheet flex-1">
      <div className="wrap space-y-16 py-12 lg:space-y-20 lg:py-16">
        <section className="grid gap-x-14 gap-y-10 lg:grid-cols-[1fr_1.25fr]">
          <div className="double-rule pt-5">
            <h2 className="text-3xl sm:text-4xl">What is this?</h2>
            <p className="mt-5 text-lg">
              Each task is stored by a smart contract under your wallet address. Only that address can change it,
              and the history of changes stays on the chain.
            </p>
            <p className="mt-4 text-ink-muted">
              It was built to demonstrate a hybrid design: permanence on-chain, speed off-chain.
            </p>
          </div>
          <dl className="grid gap-x-10 gap-y-7 border-t border-rule pt-6 sm:grid-cols-2">
            {FEATURES.map(({ title, text }) => (
              <div key={title}>
                <dt className="font-display text-xl">{title}</dt>
                <dd className="mt-1.5 text-ink-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className="double-rule pt-5 text-3xl sm:text-4xl">How it works</h2>
          <ol className="mt-8 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-5">
                <span className="numeral w-9 flex-none text-5xl italic text-copper">{i + 1}</span>
                <p className="pt-1">{step}</p>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="double-rule pt-5 text-3xl sm:text-4xl">Technology stack</h2>
          <dl className="mt-5 divide-y divide-rule">
            {STACK.map(({ layer, parts }) => (
              <div key={layer} className="gap-4 py-3.5 sm:flex sm:items-baseline">
                <dt className="font-medium">{layer}</dt>
                <span className="leader hidden sm:block" aria-hidden="true" />
                <dd className="text-ink-muted">{parts}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className="double-rule pt-5 text-3xl sm:text-4xl">Contract deployments</h2>
          <p className="mt-4 max-w-2xl text-ink-muted">
            Switch your wallet to a network with a contract address to create tasks there.
          </p>
          <ul className="mt-5 divide-y divide-rule">
            {DEPLOYMENTS.map(({ chainId, address }) => (
              <li key={chainId} className="flex flex-col gap-x-4 gap-y-1 py-3.5 sm:flex-row sm:items-center">
                <span className="flex items-center gap-3">
                  <span className="lamp ml-1" style={{ color: networkThemes[chainId].primaryColor }} />
                  <span className="font-medium">{networkThemes[chainId].name}</span>
                  <span className="text-ink-muted">Chain {chainId}</span>
                </span>
                <span className="leader hidden sm:block" aria-hidden="true" />
                {address ? (
                  <CopyButton text={address} displayText={address} className="justify-start text-left break-all" />
                ) : (
                  <span className="text-ink-subtle">Not configured</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  </>
);

export default About;
