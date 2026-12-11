export type SampleDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface SampleProgram {
  id: string;
  title: string;
  label: string;
  difficulty: SampleDifficulty;
  description: string;
  demonstrationInputs: string[];
  concepts: string[];
  code: string;
}

export const SAMPLE_PROGRAMS: SampleProgram[] = [
  // ================= BEGINNER =================
  {
    id: 'hello_world',
    title: 'hello_world.py',
    label: '1. Hello World',
    difficulty: 'Beginner',
    description: 'Greets a learner with conditional formatting and repeated output verification.',
    demonstrationInputs: ['name = "TraceGuard", count = 2', 'name = "", count = 1'],
    concepts: ['Functions', 'Conditionals', 'String Formatting', 'For Loops'],
    code: `def greet_learner(name, count):
    if len(name) == 0:
        return "Hello, World!"
    messages = []
    for i in range(count):
        messages.append(f"Hello, {name}! (#{i + 1})")
    return " | ".join(messages)

print(greet_learner("TraceGuard", 2))`,
  },
  {
    id: 'even_or_odd',
    title: 'even_or_odd.py',
    label: '2. Even or Odd',
    difficulty: 'Beginner',
    description: 'Classifies integers in a list as Even or Odd using modulo arithmetic and counters.',
    demonstrationInputs: ['nums = [2, 7, 10, 15, 0]', 'nums = [1, 3, 5]'],
    concepts: ['Modulo Operator', 'Conditionals', 'Counters', 'Iteration'],
    code: `def count_even_odd(nums):
    even_count = 0
    odd_count = 0
    for n in nums:
        if n % 2 == 0:
            even_count += 1
        else:
            odd_count += 1
    return f"Even: {even_count}, Odd: {odd_count}"

print(count_even_odd([2, 7, 10, 15, 0]))`,
  },
  {
    id: 'factorial',
    title: 'factorial.py',
    label: '3. Factorial',
    difficulty: 'Beginner',
    description: 'Computes n! iteratively with a base-case guard and multiplicative accumulator.',
    demonstrationInputs: ['n = 5', 'n = 0', 'n = 1'],
    concepts: ['Loop Bounds', 'Multiplicative Accumulator', 'Base Cases'],
    code: `def factorial(n):
    if n < 0:
        return -1
    result = 1
    for i in range(1, n + 1):
        result *= i
    return result

print(factorial(5))`,
  },
  {
    id: 'fibonacci_series',
    title: 'fibonacci_series.py',
    label: '4. Fibonacci Series',
    difficulty: 'Beginner',
    description: 'Generates the first n Fibonacci numbers iteratively using two rolling state variables.',
    demonstrationInputs: ['n = 7', 'n = 1', 'n = 0'],
    concepts: ['State Transitions', 'Loop Bounds', 'List Accumulation'],
    code: `def fibonacci_series(n):
    if n <= 0:
        return []
    series = []
    a, b = 0, 1
    for _ in range(n):
        series.append(a)
        a, b = b, a + b
    return series

print(fibonacci_series(7))`,
  },
  {
    id: 'prime_checker',
    title: 'prime_checker.py',
    label: '5. Prime Number Checker',
    difficulty: 'Beginner',
    description: 'Tests primality by checking trial divisors up to floor(sqrt(n)).',
    demonstrationInputs: ['n = 29', 'n = 2', 'n = 1', 'n = 15'],
    concepts: ['Divisibility', 'Loop Termination', 'Boolean Return'],
    code: `def is_prime(n):
    if n <= 1:
        return False
    d = 2
    while d * d <= n:
        if n % d == 0:
            return False
        d += 1
    return True

print(is_prime(29))`,
  },

  // ================= INTERMEDIATE =================
  {
    id: 'sum_natural',
    title: 'sum_natural_numbers.py',
    label: '6. Sum of Natural Numbers',
    difficulty: 'Intermediate',
    description: 'Sums integers from 1 to n with an accumulator loop—ideal for off-by-one boundary analysis.',
    demonstrationInputs: ['n = 5', 'n = 1', 'n = 0'],
    concepts: ['Range Half-Open Bounds', 'Accumulator State', 'For Loops'],
    code: `def sum_natural(n):
    if n <= 0:
        return 0
    total = 0
    for i in range(1, n + 1):
        total += i
    return total

print(sum_natural(5))`,
  },
  {
    id: 'palindrome_checker',
    title: 'palindrome_checker.py',
    label: '7. Palindrome Checker',
    difficulty: 'Intermediate',
    description: 'Two-pointer palindrome check ignoring case and non-alphanumeric characters.',
    demonstrationInputs: ['text = "RaceCar"', 'text = "TraceGuard"', 'text = "A man a plan a canal Panama"'],
    concepts: ['Two Pointers', 'While Loop Guards', 'String Indexing'],
    code: `def is_palindrome(text):
    cleaned = [ch.lower() for ch in text if ch.isalnum()]
    left = 0
    right = len(cleaned) - 1
    while left < right:
        if cleaned[left] != cleaned[right]:
            return False
        left += 1
        right -= 1
    return True

print(is_palindrome("A man a plan a canal Panama"))`,
  },
  {
    id: 'armstrong_number',
    title: 'armstrong_number.py',
    label: '8. Armstrong Number',
    difficulty: 'Intermediate',
    description: 'Checks whether an integer equals the sum of its digits raised to the power of digit count.',
    demonstrationInputs: ['n = 153', 'n = 370', 'n = 123'],
    concepts: ['Integer Digit Extraction', 'While Loops', 'Exponentiation'],
    code: `def is_armstrong(n):
    if n < 0:
        return False
    digits = str(n)
    power = len(digits)
    total = 0
    temp = n
    while temp > 0:
        digit = temp % 10
        total += digit ** power
        temp //= 10
    return total == n

print(is_armstrong(153))`,
  },
  {
    id: 'list_sorting',
    title: 'list_sorting.py',
    label: '9. List Sorting (Insertion Sort)',
    difficulty: 'Intermediate',
    description: 'Sorts an integer list in ascending order using nested comparison and shift steps.',
    demonstrationInputs: ['arr = [64, 25, 12, 22, 11]', 'arr = [1]', 'arr = []'],
    concepts: ['Nested Loops', 'In-Place Shifting', 'Comparison Operators'],
    code: `def insertion_sort(arr):
    data = list(arr)
    for i in range(1, len(data)):
        key = data[i]
        j = i - 1
        while j >= 0 and data[j] > key:
            data[j + 1] = data[j]
            j -= 1
        data[j + 1] = key
    return data

print(insertion_sort([64, 25, 12, 22, 11]))`,
  },
  {
    id: 'binary_search',
    title: 'binary_search.py',
    label: '10. Binary Search',
    difficulty: 'Intermediate',
    description: 'Classic iterative binary search with <= loop invariant and midpoint boundary updates.',
    demonstrationInputs: ['arr = [2, 5, 8, 12, 16, 23], target = 12', 'arr = [2, 5, 8, 12, 16, 23], target = 2', 'arr = [10], target = 10'],
    concepts: ['Loop Invariants', 'Boundary Comparisons', 'Index Arithmetic'],
    code: `def binary_search(arr, target):
    low = 0
    high = len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1

print(binary_search([2, 5, 8, 12, 16, 23], 12))`,
  },

  // ================= ADVANCED =================
  {
    id: 'recursive_tree_traversal',
    title: 'recursive_tree_traversal.py',
    label: '11. Recursive Tree Traversal',
    difficulty: 'Advanced',
    description: 'Builds a binary tree using classes and performs recursive inorder traversal.',
    demonstrationInputs: ['Root(4) with children [2, 6, 1, 3, 5, 7]'],
    concepts: ['Classes & Objects', 'Recursion', 'Inorder Traversal', 'Base Cases'],
    code: `class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def inorder(node, result):
    if node is None:
        return result
    inorder(node.left, result)
    result.append(node.val)
    inorder(node.right, result)
    return result

root = TreeNode(4, TreeNode(2, TreeNode(1), TreeNode(3)), TreeNode(6, TreeNode(5), TreeNode(7)))
print(inorder(root, []))`,
  },
  {
    id: 'stack_implementation',
    title: 'stack_implementation.py',
    label: '12. Stack Implementation',
    difficulty: 'Advanced',
    description: 'LIFO Stack class with bounded capacity, push/pop/peek, and balanced-parentheses check.',
    demonstrationInputs: ['expr = "((a+b)*[c-d])"', 'expr = "([)]"'],
    concepts: ['LIFO Data Structure', 'Classes & Methods', 'Boundary Guards'],
    code: `class Stack:
    def __init__(self, capacity=16):
        self.items = []
        self.capacity = capacity

    def push(self, item):
        if len(self.items) >= self.capacity:
            return False
        self.items.append(item)
        return True

    def pop(self):
        if len(self.items) == 0:
            return None
        return self.items.pop()

def is_balanced(expr):
    st = Stack()
    pairs = {')': '(', ']': '['}
    for ch in expr:
        if ch in '([':
            st.push(ch)
        elif ch in pairs:
            if st.pop() != pairs[ch]:
                return False
    return len(st.items) == 0

print(is_balanced("((a+b)*[c-d])"))`,
  },
  {
    id: 'queue_implementation',
    title: 'queue_implementation.py',
    label: '13. Queue Implementation',
    difficulty: 'Advanced',
    description: 'FIFO circular-style Queue class supporting enqueue, dequeue, and size tracking.',
    demonstrationInputs: ['Operations: enqueue(10, 20, 30), dequeue(), enqueue(40)'],
    concepts: ['FIFO Data Structure', 'Classes & Encapsulation', 'State Mutation'],
    code: `class Queue:
    def __init__(self):
        self.items = []

    def enqueue(self, value):
        self.items.append(value)

    def dequeue(self):
        if len(self.items) == 0:
            return None
        return self.items.pop(0)

    def size(self):
        return len(self.items)

q = Queue()
for v in [10, 20, 30]:
    q.enqueue(v)
first = q.dequeue()
q.enqueue(40)
print(f"dequeued={first}, remaining={q.items}, size={q.size()}")`,
  },
  {
    id: 'binary_search_tree',
    title: 'binary_search_tree.py',
    label: '14. Binary Search Tree',
    difficulty: 'Advanced',
    description: 'BST insertion and search with comparison branching and sorted traversal output.',
    demonstrationInputs: ['Insert [8, 3, 10, 1, 6, 14], search(6) & search(9)'],
    concepts: ['Binary Search Tree Invariant', 'Recursion', 'Comparison Branching'],
    code: `class BSTNode:
    def __init__(self, key):
        self.key = key
        self.left = None
        self.right = None

def insert(root, key):
    if root is None:
        return BSTNode(key)
    if key < root.key:
        root.left = insert(root.left, key)
    elif key > root.key:
        root.right = insert(root.right, key)
    return root

def search(root, target):
    if root is None:
        return False
    if root.key == target:
        return True
    if target < root.key:
        return search(root.left, target)
    return search(root.right, target)

tree = None
for k in [8, 3, 10, 1, 6, 14]:
    tree = insert(tree, k)
print(f"found_6={search(tree, 6)}, found_9={search(tree, 9)}")`,
  },
  {
    id: 'dp_fib_knapsack',
    title: 'dp_fibonacci_knapsack.py',
    label: '15. DP: Fibonacci & Knapsack',
    difficulty: 'Advanced',
    description: 'Bottom-up dynamic programming solving both Fibonacci(n) and 0/1 Knapsack.',
    demonstrationInputs: ['fib_dp(10), knapsack(cap=7, weights=[1,3,4,5], values=[1,4,5,7])'],
    concepts: ['Dynamic Programming', '2D/1D Memo Tables', 'Optimal Substructure'],
    code: `def fib_dp(n):
    if n <= 1:
        return n
    dp = [0] * (n + 1)
    dp[1] = 1
    for i in range(2, n + 1):
        dp[i] = dp[i - 1] + dp[i - 2]
    return dp[n]

def knapsack(capacity, weights, values):
    dp = [0] * (capacity + 1)
    for idx in range(len(weights)):
        w = weights[idx]
        v = values[idx]
        for cap in range(capacity, w - 1, -1):
            candidate = dp[cap - w] + v
            if candidate > dp[cap]:
                dp[cap] = candidate
    return dp[capacity]

print(f"fib10={fib_dp(10)}, knapsack={knapsack(7, [1, 3, 4, 5], [1, 4, 5, 7])}")`,
  },
];
